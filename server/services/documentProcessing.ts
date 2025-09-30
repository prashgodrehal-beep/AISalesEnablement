import { openai } from "./openai";
import { storage } from "../storage";
import { fileStorage } from "./fileStorage";
import fs from "fs/promises";
import type { DealDocument } from "@shared/schema";

interface DocumentChunk {
  text: string;
  embedding: number[];
  chunkIndex: number;
}

class DocumentProcessingService {
  private readonly CHUNK_SIZE = 1000;
  private readonly CHUNK_OVERLAP = 200;

  async processDocument(document: DealDocument): Promise<void> {
    try {
      console.log(`[DOC PROCESSING] Starting processing for document: ${document.id}`);
      
      await storage.updateDealDocumentStatus(document.id, 'processing', document.organizationId);

      const filePath = fileStorage.getFilePath(document.storagePath);
      const text = await this.extractText(filePath, document.mimeType);
      
      if (!text || text.trim().length === 0) {
        console.warn(`[DOC PROCESSING] No text extracted from document ${document.id}`);
        await storage.updateDealDocumentStatus(document.id, 'failed', document.organizationId);
        return;
      }

      const chunks = this.splitIntoChunks(text);
      console.log(`[DOC PROCESSING] Created ${chunks.length} chunks for document ${document.id}`);

      const chunksWithEmbeddings = await this.generateEmbeddings(chunks);

      for (const chunk of chunksWithEmbeddings) {
        await storage.createDocumentChunk({
          documentId: document.id,
          dealId: document.dealId,
          organizationId: document.organizationId,
          chunkIndex: chunk.chunkIndex,
          content: chunk.text,
          embedding: chunk.embedding
        });
      }

      await storage.updateDealDocumentStatus(document.id, 'processed', document.organizationId);
      console.log(`[DOC PROCESSING] Successfully processed document ${document.id}`);
    } catch (error) {
      console.error(`[DOC PROCESSING] Error processing document ${document.id}:`, error);
      await storage.updateDealDocumentStatus(document.id, 'failed', document.organizationId);
      throw error;
    }
  }

  private async extractText(filePath: string, mimeType: string): Promise<string> {
    if (mimeType === 'text/plain' || mimeType === 'text/markdown') {
      return await fs.readFile(filePath, 'utf-8');
    }

    if (mimeType === 'application/json') {
      const content = await fs.readFile(filePath, 'utf-8');
      const json = JSON.parse(content);
      return JSON.stringify(json, null, 2);
    }

    console.warn(`[DOC PROCESSING] Unsupported file type: ${mimeType}. Attempting to read as text.`);
    try {
      return await fs.readFile(filePath, 'utf-8');
    } catch {
      return '';
    }
  }

  private splitIntoChunks(text: string): string[] {
    const chunks: string[] = [];
    let start = 0;

    while (start < text.length) {
      const end = Math.min(start + this.CHUNK_SIZE, text.length);
      let chunkText = text.substring(start, end);

      let nextStart = end;
      if (end < text.length) {
        const lastPeriod = chunkText.lastIndexOf('.');
        const lastNewline = chunkText.lastIndexOf('\n');
        const breakPoint = Math.max(lastPeriod, lastNewline);
        
        if (breakPoint > this.CHUNK_SIZE / 2) {
          chunkText = text.substring(start, start + breakPoint + 1);
          nextStart = start + breakPoint + 1;
        }
      }

      if (chunkText.trim().length > 0) {
        chunks.push(chunkText.trim());
      }

      // Apply overlap: move start forward by (CHUNK_SIZE - OVERLAP) instead of full CHUNK_SIZE
      if (nextStart < text.length) {
        start = Math.max(nextStart - this.CHUNK_OVERLAP, start + 1);
      } else {
        start = nextStart;
      }
    }

    return chunks;
  }

  private async generateEmbeddings(chunks: string[]): Promise<DocumentChunk[]> {
    const chunksWithEmbeddings: DocumentChunk[] = [];

    for (let i = 0; i < chunks.length; i++) {
      const response = await openai.embeddings.create({
        model: "text-embedding-3-small",
        input: chunks[i],
      });

      chunksWithEmbeddings.push({
        text: chunks[i],
        embedding: response.data[0].embedding,
        chunkIndex: i
      });

      if (i % 10 === 0) {
        console.log(`[DOC PROCESSING] Generated embeddings for ${i + 1}/${chunks.length} chunks`);
      }
    }

    return chunksWithEmbeddings;
  }

  async findRelevantChunks(
    dealId: string,
    query: string,
    organizationId: string,
    limit: number = 5
  ): Promise<Array<{ content: string; similarity: number }>> {
    const queryEmbedding = await this.generateQueryEmbedding(query);
    const chunks = await storage.getDocumentChunksForDeal(dealId, organizationId);

    const chunksWithSimilarity = chunks.map(chunk => ({
      content: chunk.content,
      similarity: this.cosineSimilarity(queryEmbedding, chunk.embedding as number[])
    }));

    chunksWithSimilarity.sort((a, b) => b.similarity - a.similarity);
    
    return chunksWithSimilarity.slice(0, limit);
  }

  private async generateQueryEmbedding(query: string): Promise<number[]> {
    const response = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: query,
    });
    return response.data[0].embedding;
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0);
    const magnitudeA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
    const magnitudeB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
    return dotProduct / (magnitudeA * magnitudeB);
  }
}

export const documentProcessingService = new DocumentProcessingService();
