
// Client-side Knowledge Base "The Librarian"
// Implements a basic keyword/score retrieval system for RAG without external embeddings.

interface DocumentChunk {
  id: string;
  text: string;
  source: string;
  tags: string[];
}

export class VectorStore {
  private chunks: DocumentChunk[] = [];

  constructor() {}

  public async addDocument(text: string, metadata: { source: string }) {
    // 1. Chunking (Simple paragraph/sentence split)
    // Split by double newlines or max char length
    const rawChunks = text.split(/\n\s*\n/);
    
    rawChunks.forEach((chunkText) => {
      if (chunkText.trim().length < 20) return; // Skip noise
      
      this.chunks.push({
        id: Math.random().toString(36).substring(7),
        text: chunkText.trim(),
        source: metadata.source,
        tags: this.extractKeywords(chunkText)
      });
    });
    
    console.log(`[Librarian] Ingested ${rawChunks.length} chunks from ${metadata.source}`);
  }

  public async search(query: string, limit = 3): Promise<DocumentChunk[]> {
    const queryTerms = this.extractKeywords(query);
    
    if (queryTerms.length === 0) return [];

    const scored = this.chunks.map(chunk => {
      let score = 0;
      const textLower = chunk.text.toLowerCase();
      
      queryTerms.forEach(term => {
        // Simple term frequency check
        if (textLower.includes(term)) score += 1;
        // Boost if tags match
        if (chunk.tags.includes(term)) score += 2;
      });

      // boost short, relevant chunks
      if (score > 0) {
          score = score / (Math.log(chunk.text.length) + 1); 
      }

      return { chunk, score };
    });

    return scored
      .filter(s => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(s => s.chunk);
  }

  private extractKeywords(text: string): string[] {
    // Very naive stopword removal
    const stopwords = new Set(['the', 'and', 'is', 'of', 'to', 'a', 'in', 'that', 'it', 'for', 'on', 'with', 'as', 'this', 'was', 'at']);
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter(w => w.length > 3 && !stopwords.has(w));
  }
}

export const vectorDb = new VectorStore();
