from contextlib import asynccontextmanager
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path
from uuid import UUID, uuid4

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from geoalchemy2.elements import WKTElement
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from vercel import blob

from backend.app.config import get_settings
from backend.app.database import SessionLocal, engine, get_db
from backend.app.models import Base, Issue, IssueStatusEvent, Report, User, UserRole, utcnow
from backend.app.schemas import (
    Category,
    IssueDetailOut,
    IssueStatus,
    IssueSummary,
    LoginIn,
    RegisterIn,
    ReportOut,
    ReviewDecision,
    ReviewIn,
    Severity,
    StatusEventOut,
    StatusUpdateIn,
    TokenOut,
    UserOut,
)
from backend.app.security import create_access_token, current_user, hash_password, require_roles, verify_password

settings = get_settings()
PROJECT_ROOT = Path(__file__).resolve().parents[2]
FRONTEND_DIST = PROJECT_ROOT / "frontend" / "dist"
ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "open": {"under_review", "in_progress", "resolved"},
    "under_review": {"open", "in_progress", "resolved"},
    "in_progress": {"under_review", "resolved"},
    "resolved": {"open"},
}


@asynccontextmanager
async def lifespan(_: FastAPI):
    secret = settings.jwt_secret.get_secret_value()
    if len(secret) < 32 or secret == "replace-with-a-long-random-secret-before-running":
        raise RuntimeError("Set JWT_SECRET to a random value of at least 32 characters in backend/.env")
    if not settings.blob_storage_enabled:
        settings.upload_dir.mkdir(parents=True, exist_ok=True)
    async with engine.begin() as connection:
        await connection.execute(text("CREATE EXTENSION IF NOT EXISTS postgis"))
        await connection.run_sync(Base.metadata.create_all)
    if settings.bootstrap_admin_email and settings.bootstrap_admin_password:
        password = settings.bootstrap_admin_password.get_secret_value()
        if len(password) < 10:
            raise RuntimeError("BOOTSTRAP_ADMIN_PASSWORD must be at least 10 characters")
        async with SessionLocal() as db:
            existing = await db.scalar(select(User).where(User.email == settings.bootstrap_admin_email.lower()))
            if existing is None:
                db.add(
                    User(
                        email=settings.bootstrap_admin_email.lower(),
                        full_name="LATTICE Administrator",
                        password_hash=hash_password(password),
                        role=UserRole.ADMIN.value,
                    )
                )
                await db.commit()
    yield
    await engine.dispose()


app = FastAPI(
    title="LATTICE API",
    description="Citizen road-damage reports, review, and public issue tracking.",
    version="0.1.0",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["Authorization", "Content-Type"],
)
@app.get("/api/v1/health", tags=["system"])
async def health(db: AsyncSession = Depends(get_db)):
    await db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected"}


@app.post("/api/v1/auth/register", response_model=TokenOut, status_code=status.HTTP_201_CREATED, tags=["authentication"])
async def register(payload: RegisterIn, db: AsyncSession = Depends(get_db)):
    email = payload.email.lower()
    if await db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    user = User(email=email, full_name=payload.full_name.strip(), password_hash=hash_password(payload.password), role=UserRole.CITIZEN.value)
    db.add(user)
    try:
        await db.commit()
        await db.refresh(user)
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="An account with this email already exists") from None
    return TokenOut(access_token=create_access_token(user.id), user=user)


@app.post("/api/v1/auth/login", response_model=TokenOut, tags=["authentication"])
async def login(payload: LoginIn, db: AsyncSession = Depends(get_db)):
    user = await db.scalar(select(User).where(User.email == payload.email.lower()))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Email or password is incorrect")
    return TokenOut(access_token=create_access_token(user.id), user=user)


@app.get("/api/v1/auth/me", response_model=UserOut, tags=["authentication"])
async def me(user: User = Depends(current_user)):
    return user


async def save_report_image(upload: UploadFile) -> str:
    raw = await upload.read(settings.max_upload_bytes + 1)
    if len(raw) > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail="Image must be 4 MB or smaller")
    try:
        with Image.open(BytesIO(raw)) as source:
            if source.format not in {"JPEG", "PNG", "WEBP"}:
                raise HTTPException(status_code=415, detail="Upload a JPEG, PNG, or WebP image")
            if source.width * source.height > 25_000_000:
                raise HTTPException(status_code=413, detail="Image dimensions are too large")
            source.verify()
        with Image.open(BytesIO(raw)) as source:
            image = ImageOps.exif_transpose(source).convert("RGB")
            image.thumbnail((2400, 2400))
            filename = f"{uuid4().hex}.jpg"
            output = BytesIO()
            image.save(output, format="JPEG", quality=88, optimize=True)
            normalized_image = output.getvalue()
    except (UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(status_code=415, detail="The uploaded file is not a readable image") from None
    if settings.blob_storage_enabled:
        try:
            result = await blob.put_blob(
                f"lattice/reports/{filename}",
                normalized_image,
                access="private",
                content_type="image/jpeg",
                add_random_suffix=True,
            )
        except Exception as exc:
            raise HTTPException(status_code=503, detail="Image storage is unavailable. Please try again shortly") from exc
        return result.pathname
    destination = settings.upload_dir / filename
    destination.write_bytes(normalized_image)
    return f"/uploads/{filename}"


async def duplicate_candidates(db: AsyncSession, category: str, latitude: float, longitude: float) -> list[IssueSummary]:
    candidate_query = text(
        """
        SELECT id FROM issues
        WHERE category = :category AND status <> 'resolved'
          AND ST_DWithin(location,
              ST_SetSRID(ST_MakePoint(:longitude, :latitude), 4326)::geography,
              50)
        ORDER BY ST_Distance(location,
              ST_SetSRID(ST_MakePoint(:longitude, :latitude), 4326)::geography)
        LIMIT 5
        """
    )
    ids = list((await db.execute(candidate_query, {"category": category, "latitude": latitude, "longitude": longitude})).scalars())
    if not ids:
        return []
    count_query = select(Report.issue_id, func.count(Report.id)).where(Report.issue_id.in_(ids)).group_by(Report.issue_id)
    counts = {row[0]: row[1] + 1 for row in (await db.execute(count_query)).all()}
    candidates = await db.scalars(select(Issue).where(Issue.id.in_(ids)))
    by_id = {issue.id: issue for issue in candidates}
    ordered = [by_id[issue_id] for issue_id in ids if issue_id in by_id]
    return [IssueSummary(**issue_dict(issue), report_count=counts.get(issue.id, 1)) for issue in ordered]


def issue_dict(issue: Issue) -> dict:
    return {
        "id": issue.id,
        "category": issue.category,
        "description": issue.description,
        "latitude": issue.latitude,
        "longitude": issue.longitude,
        "severity": issue.severity,
        "status": issue.status,
        "created_at": issue.created_at,
        "updated_at": issue.updated_at,
    }


def report_dict(report: Report) -> dict:
    return {
        "id": report.id,
        "category": report.category,
        "description": report.description,
        "latitude": report.latitude,
        "longitude": report.longitude,
        "severity": report.severity,
        "image_url": f"/api/v1/reports/{report.id}/image",
        "status": report.status,
        "issue_id": report.issue_id,
        "reviewer_note": report.reviewer_note,
        "created_at": report.created_at,
    }


@app.post("/api/v1/reports", response_model=ReportOut, status_code=status.HTTP_201_CREATED, tags=["reports"])
async def create_report(
    category: Category = Form(...),
    description: str = Form(..., min_length=8, max_length=2000),
    latitude: float = Form(..., ge=-90, le=90),
    longitude: float = Form(..., ge=-180, le=180),
    severity: Severity = Form(Severity.UNSPECIFIED),
    image: UploadFile = File(...),
    user: User = Depends(require_roles(UserRole.CITIZEN)),
    db: AsyncSession = Depends(get_db),
):
    image_url = await save_report_image(image)
    report = Report(
        reporter_id=user.id,
        category=category.value,
        description=description.strip(),
        latitude=latitude,
        longitude=longitude,
        location=WKTElement(f"POINT({longitude} {latitude})", srid=4326),
        severity=severity.value,
        image_url=image_url,
        status="pending_review",
    )
    db.add(report)
    await db.commit()
    await db.refresh(report)
    return ReportOut(**report_dict(report))


@app.get("/api/v1/reports/mine", response_model=list[ReportOut], tags=["reports"])
async def my_reports(user: User = Depends(current_user), db: AsyncSession = Depends(get_db)):
    reports = await db.scalars(select(Report).where(Report.reporter_id == user.id).order_by(Report.created_at.desc()).limit(100))
    return [ReportOut(**report_dict(report)) for report in reports]


@app.get("/api/v1/reports/{report_id}/image", tags=["reports"], include_in_schema=False)
async def report_image(
    report_id: UUID,
    user: User = Depends(current_user),
    db: AsyncSession = Depends(get_db),
):
    report = await db.scalar(select(Report).where(Report.id == report_id))
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found")
    can_review = user.role in {UserRole.REVIEWER.value, UserRole.ADMIN.value}
    if report.reporter_id != user.id and not can_review and report.status != "verified":
        raise HTTPException(status_code=403, detail="This report image is not available to your account")
    if settings.blob_storage_enabled:
        try:
            result = await blob.get_blob(report.image_url, access="private")
        except blob.BlobNotFoundError:
            raise HTTPException(status_code=404, detail="Report image not found") from None
        return Response(
            content=result.body,
            media_type="image/jpeg",
            headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"},
        )
    local_path = settings.upload_dir / Path(report.image_url).name
    if not local_path.is_file():
        raise HTTPException(status_code=404, detail="Report image not found")
    return FileResponse(
        local_path,
        media_type="image/jpeg",
        headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"},
    )


@app.get("/api/v1/reports/pending", response_model=list[ReportOut], tags=["review"])
async def pending_reports(
    _: User = Depends(require_roles(UserRole.REVIEWER, UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    reports = await db.scalars(select(Report).where(Report.status == "pending_review").order_by(Report.created_at.asc()).limit(100))
    result = []
    for report in reports:
        candidates = await duplicate_candidates(db, report.category, report.latitude, report.longitude)
        result.append(ReportOut(**report_dict(report), candidate_issues=candidates))
    return result


@app.post("/api/v1/reports/{report_id}/review", response_model=ReportOut, tags=["review"])
async def review_report(
    report_id: UUID,
    payload: ReviewIn,
    user: User = Depends(require_roles(UserRole.REVIEWER, UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    report = await db.scalar(select(Report).where(Report.id == report_id).with_for_update())
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found")
    if report.status != "pending_review":
        raise HTTPException(status_code=409, detail="This report has already been reviewed")
    if payload.decision is ReviewDecision.REJECT:
        report.status = "rejected"
        report.reviewer_note = payload.note
        report.reviewed_at = utcnow()
    else:
        issue: Issue | None = None
        if payload.duplicate_of_issue_id:
            issue = await db.scalar(select(Issue).where(Issue.id == payload.duplicate_of_issue_id).with_for_update())
            if issue is None:
                raise HTTPException(status_code=404, detail="Selected issue was not found")
            if issue.category != report.category or issue.status == "resolved":
                raise HTTPException(status_code=422, detail="A report can only be attached to an open issue of the same category")
            nearby = await db.scalar(
                text(
                    "SELECT ST_DWithin(location, ST_SetSRID(ST_MakePoint(:longitude, :latitude), 4326)::geography, 50) "
                    "FROM issues WHERE id = :issue_id"
                ),
                {"issue_id": issue.id, "latitude": report.latitude, "longitude": report.longitude},
            )
            if not nearby:
                raise HTTPException(status_code=422, detail="Selected issue is more than 50 metres away")
        else:
            issue = Issue(
                category=report.category,
                description=report.description,
                latitude=report.latitude,
                longitude=report.longitude,
                location=WKTElement(f"POINT({report.longitude} {report.latitude})", srid=4326),
                severity=report.severity,
                status="open",
                created_by_id=user.id,
            )
            db.add(issue)
            await db.flush()
            db.add(IssueStatusEvent(issue_id=issue.id, actor_id=user.id, from_status=None, to_status="open", note="Verified community report"))
        report.status = "verified"
        report.issue_id = issue.id
        report.reviewer_note = payload.note
        report.reviewed_at = utcnow()
    await db.commit()
    await db.refresh(report)
    return ReportOut(**report_dict(report))


@app.get("/api/v1/issues", response_model=list[IssueSummary], tags=["issues"])
async def public_issues(
    latitude: float | None = None,
    longitude: float | None = None,
    radius_m: int = 5000,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
):
    if (latitude is None) != (longitude is None):
        raise HTTPException(status_code=422, detail="Provide both latitude and longitude for nearby search")
    if not 1 <= radius_m <= 100_000 or not 1 <= limit <= 200:
        raise HTTPException(status_code=422, detail="Search radius or result limit is outside the allowed range")
    query = select(Issue).where(Issue.status != "resolved").order_by(Issue.created_at.desc()).limit(limit)
    if latitude is not None and longitude is not None:
        query = query.where(
            text(
                "ST_DWithin(issues.location, "
                "ST_SetSRID(ST_MakePoint(:longitude, :latitude),4326)::geography, :radius_m)"
            )
        ).params(longitude=longitude, latitude=latitude, radius_m=radius_m)
    issues = list(await db.scalars(query))
    if not issues:
        return []
    counts = {
        row[0]: row[1]
        for row in (
            await db.execute(select(Report.issue_id, func.count(Report.id)).where(Report.issue_id.in_([issue.id for issue in issues])).group_by(Report.issue_id))
        ).all()
    }
    return [IssueSummary(**issue_dict(issue), report_count=counts.get(issue.id, 1)) for issue in issues]


@app.get("/api/v1/issues/{issue_id}", response_model=IssueDetailOut, tags=["issues"])
async def issue_detail(issue_id: UUID, db: AsyncSession = Depends(get_db)):
    issue = await db.scalar(select(Issue).where(Issue.id == issue_id))
    if issue is None:
        raise HTTPException(status_code=404, detail="Issue not found")
    event_rows = await db.scalars(select(IssueStatusEvent).where(IssueStatusEvent.issue_id == issue_id).order_by(IssueStatusEvent.created_at.asc()))
    count = await db.scalar(select(func.count(Report.id)).where(Report.issue_id == issue.id))
    events = [StatusEventOut(id=row.id, from_status=row.from_status, to_status=row.to_status, note=row.note, created_at=row.created_at) for row in event_rows]
    return IssueDetailOut(**issue_dict(issue), report_count=count or 1, events=events)


@app.patch("/api/v1/issues/{issue_id}/status", response_model=IssueDetailOut, tags=["issues"])
async def update_issue_status(
    issue_id: UUID,
    payload: StatusUpdateIn,
    user: User = Depends(require_roles(UserRole.AUTHORITY, UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    issue = await db.scalar(select(Issue).where(Issue.id == issue_id).with_for_update())
    if issue is None:
        raise HTTPException(status_code=404, detail="Issue not found")
    next_status = payload.status.value
    if next_status == issue.status:
        raise HTTPException(status_code=409, detail="Issue already has this status")
    if next_status not in ALLOWED_TRANSITIONS.get(issue.status, set()):
        raise HTTPException(status_code=422, detail=f"Cannot move an issue from {issue.status} to {next_status}")
    prior_status = issue.status
    issue.status = next_status
    issue.updated_at = datetime.now(timezone.utc)
    db.add(IssueStatusEvent(issue_id=issue.id, actor_id=user.id, from_status=prior_status, to_status=next_status, note=payload.note))
    await db.commit()
    await db.refresh(issue)
    return await issue_detail(issue.id, db)


if FRONTEND_DIST.is_dir():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST), html=True), name="frontend")
