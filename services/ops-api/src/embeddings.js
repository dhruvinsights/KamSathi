/** Optional Vertex AI vector embeddings. This module is only used when explicitly enabled. */
export function createVertexEmbeddingProvider({ project, location = 'global', model = 'gemini-embedding-001' }) {
  let clientPromise;
  const client = () => {
    if (!project) throw new Error('GOOGLE_CLOUD_PROJECT is required for Vertex AI embeddings');
    clientPromise ??= import('@google/genai').then(({ GoogleGenAI }) => new GoogleGenAI({
      vertexai: true, project, location,
    }));
    return clientPromise;
  };

  async function embed(texts, taskType) {
    const genai = await client();
    const response = await genai.models.embedContent({
      model,
      contents: texts,
      config: { taskType, outputDimensionality: 768 },
    });
    const vectors = response.embeddings?.map((item) => item.values);
    if (!vectors || vectors.length !== texts.length || vectors.some((v) => !Array.isArray(v))) {
      throw new Error('Vertex AI returned an incomplete embedding batch');
    }
    return vectors;
  }

  return {
    async embedDocuments(chunks) {
      const vectors = [];
      // Vertex AI accepts up to 250 inputs per request; batches keep upload reindexing bounded.
      for (let i = 0; i < chunks.length; i += 100) {
        const batch = chunks.slice(i, i + 100);
        vectors.push(...await embed(batch.map((c) => `${c.title}\n${c.section}\n${c.text}`), 'RETRIEVAL_DOCUMENT'));
      }
      return vectors;
    },
    async embedQuery(query) {
      return (await embed([query], 'RETRIEVAL_QUERY'))[0];
    },
  };
}
