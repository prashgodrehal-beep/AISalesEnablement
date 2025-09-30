import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

export interface FileUploadResult {
  storagePath: string;
  sizeBytes: number;
  checksum: string;
}

export interface FileStorageConfig {
  baseDir: string;
  maxFileSizeMB: number;
  allowedMimeTypes: string[];
}

export class FileStorageService {
  private config: FileStorageConfig;

  constructor(config?: Partial<FileStorageConfig>) {
    this.config = {
      baseDir: config?.baseDir || path.join(process.cwd(), "uploads", "deal-documents"),
      maxFileSizeMB: config?.maxFileSizeMB || 25,
      allowedMimeTypes: config?.allowedMimeTypes || [
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // .docx
        "application/msword", // .doc
        "text/plain",
        "text/csv",
        "application/vnd.ms-excel", // .xls
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", // .xlsx
        "message/rfc822", // .eml
        "application/vnd.ms-outlook", // .msg
      ],
    };
  }

  /**
   * Sanitize identifier to prevent path traversal
   */
  private sanitizeIdentifier(id: string): string {
    // Only allow alphanumeric, hyphens, and underscores
    const sanitized = id.replace(/[^a-zA-Z0-9_-]/g, "");
    if (sanitized !== id) {
      throw new Error(`Invalid identifier: contains illegal characters`);
    }
    if (sanitized.length === 0) {
      throw new Error(`Invalid identifier: cannot be empty`);
    }
    return sanitized;
  }

  /**
   * Validate path is within base directory to prevent traversal
   */
  private validatePath(filePath: string): string {
    const resolvedPath = path.resolve(this.config.baseDir, filePath);
    const resolvedBase = path.resolve(this.config.baseDir);
    
    if (!resolvedPath.startsWith(resolvedBase + path.sep) && resolvedPath !== resolvedBase) {
      throw new Error(`Path traversal detected: ${filePath}`);
    }
    
    return resolvedPath;
  }

  /**
   * Store a file with organization and deal scoping
   */
  async storeFile(
    file: Express.Multer.File,
    organizationId: string,
    dealId: string
  ): Promise<FileUploadResult> {
    // Sanitize identifiers to prevent path traversal
    const safeOrgId = this.sanitizeIdentifier(organizationId);
    const safeDealId = this.sanitizeIdentifier(dealId);

    // Validate file size
    const fileSizeMB = file.size / (1024 * 1024);
    if (fileSizeMB > this.config.maxFileSizeMB) {
      throw new Error(`File size exceeds maximum allowed size of ${this.config.maxFileSizeMB}MB`);
    }

    // Validate MIME type
    if (!this.config.allowedMimeTypes.includes(file.mimetype)) {
      throw new Error(`File type ${file.mimetype} is not allowed`);
    }

    // Create directory structure: baseDir/organizationId/dealId
    const orgDealDir = this.validatePath(path.join(safeOrgId, safeDealId));
    await fs.mkdir(orgDealDir, { recursive: true });

    // Generate unique filename to avoid collisions
    const timestamp = Date.now();
    const randomSuffix = crypto.randomBytes(4).toString("hex");
    const ext = path.extname(file.originalname);
    const baseName = path.basename(file.originalname, ext);
    const sanitizedName = baseName.replace(/[^a-zA-Z0-9-_]/g, "_");
    const uniqueFilename = `${sanitizedName}_${timestamp}_${randomSuffix}${ext}`;

    // Full storage path relative to base directory
    const relativePath = path.join(safeOrgId, safeDealId, uniqueFilename);
    const fullPath = this.validatePath(relativePath);

    // Move uploaded file to storage location
    await fs.copyFile(file.path, fullPath);
    
    // Calculate checksum for integrity verification
    const fileBuffer = await fs.readFile(fullPath);
    const checksum = crypto.createHash("sha256").update(fileBuffer).digest("hex");

    // Clean up temporary upload file
    await fs.unlink(file.path).catch(() => {});

    return {
      storagePath: relativePath,
      sizeBytes: file.size,
      checksum,
    };
  }

  /**
   * Get file path for download
   */
  getFilePath(storagePath: string): string {
    return this.validatePath(storagePath);
  }

  /**
   * Check if file exists
   */
  async fileExists(storagePath: string): Promise<boolean> {
    try {
      await fs.access(this.getFilePath(storagePath));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Delete a file
   */
  async deleteFile(storagePath: string): Promise<void> {
    const fullPath = this.getFilePath(storagePath);
    try {
      await fs.unlink(fullPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        throw error;
      }
      // File doesn't exist, ignore
    }
  }

  /**
   * Read file content
   */
  async readFile(storagePath: string): Promise<Buffer> {
    const fullPath = this.getFilePath(storagePath);
    return await fs.readFile(fullPath);
  }
}

export const fileStorage = new FileStorageService();
