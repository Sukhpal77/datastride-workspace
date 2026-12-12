export const downloadUrl = (id: string, versionId?: string) =>
  `/api/documents/${id}${versionId ? `/versions/${versionId}` : ""}/content`;
