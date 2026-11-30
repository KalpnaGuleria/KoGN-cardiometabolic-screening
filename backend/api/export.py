import csv
import io
from datetime import datetime, timezone
from xml.sax.saxutils import escape

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from backend.auth.dependencies import get_current_clinic
from backend.database.connection import get_collection

router = APIRouter(prefix="/export", tags=["Exports"])
NAVY = colors.HexColor("#143344")
TEAL = colors.HexColor("#087e83")
MIST = colors.HexColor("#dff3f1")
MUTED = colors.HexColor("#4b6571")
BORDER = colors.HexColor("#cfe4e3")


@router.get("/patients/csv")
async def export_patients_csv(clinic: dict = Depends(get_current_clinic)):
    clinic_id = clinic["clinic_id"]
    patients = await get_collection("patients").find({"clinic_id": clinic_id}).to_list(1000)

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Patient ID", "MRN", "First Name", "Last Name", "Age", "Sex",
        "Phone", "Consent Given", "Consent Timestamp", "Created At",
        "Last Assessment Date", "Last Risk Status", "Last Risk Probability (%)", "Flagged"
    ])
    for patient in patients:
        probability = patient.get("last_probability")
        writer.writerow([
            patient.get("patient_id", ""), patient.get("mrn", ""),
            patient.get("first_name", ""), patient.get("last_name", ""),
            patient.get("age", ""), patient.get("sex", ""), patient.get("phone", ""),
            "YES" if patient.get("consent_given") else "NO",
            patient.get("consent_timestamp", ""), patient.get("created_at", ""),
            patient.get("last_assessment_date") or "N/A",
            patient.get("last_risk_status") or "N/A",
            f"{float(probability) * 100:.1f}%" if probability is not None else "N/A",
            "YES" if patient.get("is_flagged") else "NO"
        ])

    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=KoGN_Patient_Roster_{clinic_id}.csv"}
    )


def _report_pdf(assessment: dict, clinic_name: str) -> bytes:
    buffer = io.BytesIO()
    document = SimpleDocTemplate(
        buffer, pagesize=A4, rightMargin=46, leftMargin=46,
        topMargin=36, bottomMargin=42, title="KoGN Cardiometabolic Risk Profile"
    )
    title = ParagraphStyle("title", fontName="Helvetica-Bold", fontSize=19, leading=24, textColor=NAVY, spaceAfter=8)
    heading = ParagraphStyle("heading", fontName="Helvetica-Bold", fontSize=10, leading=13, textColor=TEAL, spaceBefore=11, spaceAfter=5)
    body = ParagraphStyle("body", fontName="Helvetica", fontSize=9.3, leading=13, textColor=NAVY)
    small = ParagraphStyle("small", parent=body, fontSize=8, leading=12, textColor=MUTED)
    center = ParagraphStyle("center", parent=body, alignment=TA_CENTER, fontName="Helvetica-Bold")

    def safe(value):
        return escape(str(value if value is not None and value != "" else "—"))

    def para(value, style=body):
        return Paragraph(safe(value), style)

    def section(label, content):
        return [Paragraph(label, heading), para(content)]

    def footer(canvas, doc):
        canvas.saveState()
        width, _ = A4
        canvas.setStrokeColor(BORDER)
        canvas.line(46, 36, width - 46, 36)
        canvas.setFillColor(MUTED)
        canvas.setFont("Helvetica", 8)
        canvas.drawString(46, 24, "KoGN · Clinical screening tool · Not a medical diagnosis")
        canvas.drawRightString(width - 46, 24, f"Page {doc.page}")
        canvas.restoreState()

    probability = float(assessment.get("probability") or 0) * 100
    threshold = float(assessment.get("threshold") or 0.5) * 100
    risk = "ELEVATED" if assessment.get("binary_prediction") == 1 else "STANDARD"
    timestamp = assessment.get("timestamp")
    try:
        report_date = datetime.fromisoformat(timestamp.replace("Z", "+00:00")).astimezone(timezone.utc).strftime("%d %b %Y, %H:%M UTC")
    except (AttributeError, TypeError, ValueError):
        report_date = timestamp
    story = [
        Paragraph("KoGN", ParagraphStyle("brand", parent=title, fontSize=14, textColor=TEAL, spaceAfter=6)),
        Paragraph("Cardiometabolic Risk Profile", title),
        para(clinic_name, small),
        Spacer(1, 5),
    ]

    metadata = Table([
        [para("Assessment ID", small), para(assessment.get("assessment_id")), para("Date", small), para(report_date)],
        [para("Model", small), para(assessment.get("model_version")), para("Status", small), para(assessment.get("prediction_status"))],
    ], colWidths=[80, 167, 52, 204])
    metadata.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f6fbfa")),
        ("BOX", (0, 0), (-1, -1), .5, BORDER),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 9),
        ("RIGHTPADDING", (0, 0), (-1, -1), 9),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.extend([metadata, Spacer(1, 8)])

    metrics = Table([
        [para("CARDIOMETABOLIC RISK", small), para("PREDICTED PRS", small)],
        [Paragraph(safe(risk), ParagraphStyle("risk", parent=center, fontSize=16, leading=20, textColor=TEAL)),
         Paragraph(safe(assessment.get("prs_band")) + " PRS", ParagraphStyle("prs", parent=center, fontSize=16, leading=20, textColor=TEAL))],
        [para(f"Probability {probability:.1f}% · Threshold {threshold:.1f}%", small),
         para(f"Predicted z-score {float(assessment.get('predicted_prs_z') or 0):+.2f} SD", small)],
    ], colWidths=[251.5, 251.5])
    metrics.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), MIST),
        ("BOX", (0, 0), (-1, -1), .5, BORDER),
        ("LINEBEFORE", (1, 0), (1, -1), .5, BORDER),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 12),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(metrics)
    story.extend(section("CLINICAL SUMMARY", assessment.get("clinical_summary")))

    drivers = assessment.get("top_drivers") or []
    story.append(Paragraph("PATIENT-SPECIFIC RISK DRIVERS", heading))
    if drivers:
        rows = [[para("Feature", small), para("Value", small), para("SHAP", small), para("Direction", small)]]
        for driver in drivers:
            value = driver.get("patient_value")
            shap = driver.get("shap_value")
            rows.append([
                para(driver.get("feature_label")), para(value),
                para(f"{float(shap):+.4f}" if shap is not None else "—"),
                para(str(driver.get("impact") or "—").replace("_", " ").title()),
            ])
        table = Table(rows, colWidths=[205, 85, 75, 138], repeatRows=1)
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), MIST),
            ("GRID", (0, 0), (-1, -1), .4, BORDER),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 7),
            ("RIGHTPADDING", (0, 0), (-1, -1), 7),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(table)
    else:
        story.append(para("Individual feature attribution was unavailable for this assessment.", small))

    story.append(Paragraph("CLINICAL AND LIFESTYLE RECOMMENDATIONS", heading))
    recommendations = assessment.get("recommendations") or []
    if recommendations:
        story.extend([para(f"• {item}") for item in recommendations])
    else:
        story.append(para("No recommendations recorded for this assessment.", small))

    story.append(Spacer(1, 9))
    story.append(para(
        "Clinical screening only; this report is not a medical diagnosis. Predicted PRS is inferred from clinical traits and does not replace direct genomic testing.",
        small
    ))
    document.build(story, onFirstPage=footer, onLaterPages=footer)
    return buffer.getvalue()


@router.get("/assessment/{assessment_id}/pdf")
async def export_assessment_pdf(assessment_id: str, clinic: dict = Depends(get_current_clinic)):
    assessment = await get_collection("assessments").find_one({
        "clinic_id": clinic["clinic_id"], "assessment_id": assessment_id
    })
    if not assessment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assessment record not found.")

    pdf = _report_pdf(assessment, clinic.get("clinic_name", "Clinic"))
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=KoGN_Assessment_{assessment_id}.pdf"}
    )
