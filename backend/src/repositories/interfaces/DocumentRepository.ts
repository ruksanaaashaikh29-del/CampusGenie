import type {
  DocumentFilter,
  DocumentRecord,
  DocumentStatus,
  RegisterDocumentInput,
  UpdateDocumentInput,
} from '../../types/repositories.js';

export interface DocumentRepository {
  registerDocument(input: RegisterDocumentInput): Promise<DocumentRecord>;
  getDocumentById(documentId: string): Promise<DocumentRecord | null>;
  listDocuments(filter?: DocumentFilter): Promise<DocumentRecord[]>;
  updateDocumentMetadata(
    documentId: string,
    updates: UpdateDocumentInput,
  ): Promise<DocumentRecord>;
  setDocumentStatus(
    documentId: string,
    status: DocumentStatus,
  ): Promise<DocumentRecord>;
}
