from fastapi import APIRouter, UploadFile, File, HTTPException, status, Depends
from backend.services.report_parser import process_lab_report
from backend.auth.dependencies import get_current_clinic

router = APIRouter(prefix="/reports", tags=["Lab Reports Extraction"])
MAX_REPORT_BYTES = 10 * 1024 * 1024

@router.post("/extract")
async def extract_report_data(
    file: UploadFile = File(...),
    clinic: dict = Depends(get_current_clinic)
):
    if not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded report file must have a valid filename."
        )
    if file.filename.rsplit('.', 1)[-1].lower() not in {"pdf", "png", "jpg", "jpeg"}:
        raise HTTPException(status_code=400, detail="Upload a PDF, PNG, or JPEG report.")

    content = await file.read(MAX_REPORT_BYTES + 1)
    if len(content) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty."
        )
    if len(content) > MAX_REPORT_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Report files must be 10 MB or smaller.",
        )

    try:
        parsed_result = process_lab_report(content, file.filename)
        return {
            "status": "SUCCESS",
            "clinic_id": clinic["clinic_id"],
            "filename": file.filename,
            "extracted_values": parsed_result["extracted_values"],
            "field_details": parsed_result.get("field_details", {}),
            "extracted_labs": parsed_result["extracted_labs"],
            "confidence": parsed_result["confidence"],
            "missing_fields": parsed_result["missing_fields"],
            "field_provenance": parsed_result["field_provenance"],
            "raw_text_snippet": parsed_result.get("raw_text_snippet", "")
        }
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not extract this report. Try a clear PDF or image."
        )
