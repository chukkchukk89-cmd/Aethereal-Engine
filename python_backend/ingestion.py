
import tempfile
import aiofiles
import os
import logging
from pathlib import Path
from fastapi import UploadFile, HTTPException
from typing import Dict
from core.librarian import librarian
import PyPDF2
import docx

logger = logging.getLogger("Ingestion")

async def process_uploaded_file(file: UploadFile) -> Dict[str, str]:
    """
    Saves an uploaded file to an isolated temporary directory, reads its content,
    and then ingests it into the Librarian (Vector DB).
    Supports: .txt, .md, .json, .pdf, .docx
    
    Args:
        file: The uploaded file object.
        
    Returns:
        A dictionary containing the filename and processing status.
    """
    
    # Security: Sanitize filename to prevent Path Traversal
    filename = os.path.basename(file.filename or "unknown")
    ext = Path(filename).suffix.lower()
    
    # Validation
    allowed_exts = [".txt", ".md", ".json", ".pdf", ".docx"]
    if ext not in allowed_exts:
         raise HTTPException(status_code=400, detail=f"Unsupported file type: {ext}. Allowed: {allowed_exts}")

    # Create a temporary directory that exists ONLY for this block
    with tempfile.TemporaryDirectory() as temp_dir:
        temp_path = Path(temp_dir)
        file_path = temp_path / filename
        
        try:
            # 1. Save File to Disk
            async with aiofiles.open(file_path, 'wb') as out_file:
                while content := await file.read(1024 * 1024):  # 1MB chunks
                    await out_file.write(content)
            
            # 2. Extract Text with Limits
            text_content = ""
            
            if ext == ".pdf":
                text_content = _extract_pdf(file_path)
            elif ext == ".docx":
                text_content = _extract_docx(file_path)
            else:
                # Text-based formats
                async with aiofiles.open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                    text_content = await f.read()
            
            # Security: Zip Bomb / Ram Exhaustion Protection
            MAX_TEXT_LENGTH = 500_000 # 500KB limit (approx 100k tokens)
            if len(text_content) > MAX_TEXT_LENGTH:
                logger.warning(f"File {filename} truncated. Size {len(text_content)} > {MAX_TEXT_LENGTH}")
                text_content = text_content[:MAX_TEXT_LENGTH] + "\n...[TRUNCATED DUE TO SIZE LIMIT]..."

            if not text_content.strip():
                raise HTTPException(status_code=400, detail="File is empty or text extraction failed.")

            # 3. Ingest into Librarian (Vector DB)
            success = librarian.ingest_text(filename, text_content)
            
            if not success:
                raise Exception("Vector embedding failed.")

            return {
                "filename": filename,
                "content_preview": text_content[:200] + "...",
                "status": "ingested_into_knowledge_base"
            }
            
        except HTTPException as he:
            raise he
        except Exception as e:
            logger.error(f"File processing failed: {e}")
            raise HTTPException(status_code=500, detail=f"File processing failed: {str(e)}")

def _extract_pdf(path: Path) -> str:
    text = ""
    try:
        with open(path, 'rb') as f:
            reader = PyPDF2.PdfReader(f)
            for page in reader.pages:
                extracted = page.extract_text()
                if extracted:
                    text += extracted + "\n"
    except Exception as e:
        logger.error(f"PDF Extraction Error: {e}")
        raise HTTPException(status_code=400, detail="Corrupt or unreadable PDF.")
    return text

def _extract_docx(path: Path) -> str:
    text = ""
    try:
        doc = docx.Document(path)
        for para in doc.paragraphs:
            text += para.text + "\n"
    except Exception as e:
        logger.error(f"DOCX Extraction Error: {e}")
        raise HTTPException(status_code=400, detail="Corrupt or unreadable DOCX.")
    return text
