import { QdrantClient } from '@qdrant/js-client-rest';

const COLLECTION = process.env.QDRANT_COLLECTION || 'repo_embeddings';
const VECTOR_SIZE = 1536; // text-embedding-3-small output size

class VectorDB {
  private client: QdrantClient;

  constructor() {
    this.client = new QdrantClient({
      url: process.env.QDRANT_URL || 'http://localhost:6333',
      apiKey: process.env.QDRANT_API_KEY,
    });
  }

  async ensureCollection(): Promise<void> {
    const collections = await this.client.getCollections();
    const exists = collections.collections.some(c => c.name === COLLECTION);
    if (!exists) {
      await this.client.createCollection(COLLECTION, {
        vectors: { size: VECTOR_SIZE, distance: 'Cosine' },
        optimizers_config: { default_segment_number: 2 },
        replication_factor: 1,
      });
      console.log(`[Qdrant] Created collection: ${COLLECTION}`);
    }
  }

  async upsertPoints(points: Array<{
    id: string;
    vector: number[];
    payload: Record<string, unknown>;
  }>): Promise<void> {
    await this.client.upsert(COLLECTION, {
      wait: true,
      points: points.map(p => ({
        id: p.id,
        vector: p.vector,
        payload: p.payload,
      })),
    });
  }

  async search(
    vector: number[],
    repoId: string,
    limit = 8
  ): Promise<Array<{ id: string; score: number; payload: Record<string, unknown> }>> {
    const results = await this.client.search(COLLECTION, {
      vector,
      limit,
      filter: { must: [{ key: 'repoId', match: { value: repoId } }] },
      with_payload: true,
    });

    return results.map(r => ({
      id: String(r.id),
      score: r.score,
      payload: (r.payload || {}) as Record<string, unknown>,
    }));
  }

  async deleteByRepoId(repoId: string): Promise<void> {
    await this.client.delete(COLLECTION, {
      wait: true,
      filter: { must: [{ key: 'repoId', match: { value: repoId } }] },
    });
  }
}

export const vectorDb = new VectorDB();
