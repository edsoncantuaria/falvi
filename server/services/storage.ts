import { mkdirSync, rmSync } from 'node:fs';
import { join, extname } from 'node:path';

const VIDEO_EXTENSIONS = new Set(['.mp4', '.mov', '.mkv']);

export function isVideoName(name: string): boolean {
  return VIDEO_EXTENSIONS.has(extname(name).toLowerCase());
}

/** Caminhos de um projeto no disco; tudo fica sob DATA_DIR/projects/<id>. */
export class ProjectFiles {
  readonly root: string;

  constructor(dataDir: string, projectId: string) {
    this.root = join(dataDir, 'projects', projectId);
  }

  ensure(): this {
    mkdirSync(this.root, { recursive: true });
    return this;
  }

  source(fileName: string): string {
    return join(this.root, `source${extname(fileName).toLowerCase()}`);
  }

  get proxy(): string {
    return join(this.root, 'proxy.webm');
  }
  get peaks(): string {
    return join(this.root, 'peaks.json');
  }
  get subtitleImport(): string {
    return join(this.root, 'import.txt');
  }
  get thumbsDir(): string {
    return join(this.root, 'thumbs');
  }
  get audio(): string {
    return join(this.root, 'audio.mp3');
  }
  renderDir(renderId: string): string {
    return join(this.root, 'renders', renderId);
  }

  remove(): void {
    rmSync(this.root, { recursive: true, force: true });
  }
}
