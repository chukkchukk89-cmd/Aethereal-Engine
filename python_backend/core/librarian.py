import chromadb
import uuid
import logging
from typing import List, Dict

logger = logging.getLogger("AethelredLibrarian")

import os

class Librarian:
    """
    The Knowledge Layer.
    Wraps ChromaDB to provide semantic search over uploaded documents.
    Uses default local embeddings (all-MiniLM-L6-v2) for zero-cost operation.
    """

    def __init__(self, persist_path: str = None):
        if persist_path is None:
            persist_path = os.getenv("PERSIST_DIRECTORY", "./aethelred_knowledge")
            
        self.client = chromadb.PersistentClient(path=persist_path)
        
        # Get or create the collection
        # Default embedding function is used automatically (sentence-transformers)
        self.collection = self.client.get_or_create_collection(name="project_documents")

    def ingest_text(self, filename: str, text: str, chunk_size: int = 500):
        """
        Splits text into chunks and stores them in the vector database.
        """
        try:
            # Simple chunking strategy
            chunks = [text[i:i+chunk_size] for i in range(0, len(text), chunk_size)]
            
            ids = [str(uuid.uuid4()) for _ in chunks]
            metadatas = [{"source": filename, "chunk_index": i} for i in range(len(chunks))]
            
            self.collection.add(
                documents=chunks,
                metadatas=metadatas,
                ids=ids
            )
            logger.info(f"Ingested {len(chunks)} chunks from {filename}")
            return True
        except Exception as e:
            logger.error(f"Failed to ingest document {filename}: {e}")
            return False

    def query_context(self, query: str, n_results: int = 3) -> List[str]:
        """
        Retrieves semantically relevant text chunks for a given query.
        """
        try:
            results = self.collection.query(
                query_texts=[query],
                n_results=n_results
            )
            
            # Chroma returns a list of lists (one per query). We only have one query.
            if results['documents'] and results['documents'][0]:
                return results['documents'][0]
            return []
        except Exception as e:
            logger.error(f"Librarian query failed: {e}")
            return []

# Singleton Instance
librarian = Librarian()
