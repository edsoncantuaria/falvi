/** Fila em processo, uma tarefa por vez: o ffmpeg já usa todos os núcleos. */
export class JobQueue {
  private tail: Promise<void> = Promise.resolve();
  private pending = 0;

  enqueue(task: () => Promise<void>): void {
    this.pending += 1;
    this.tail = this.tail
      .then(task)
      .catch((error: unknown) => console.error('tarefa falhou', error))
      .finally(() => {
        this.pending -= 1;
      });
  }

  /** Resolve quando a fila esvaziar; usado por testes e pelo desligamento do servidor. */
  async idle(): Promise<void> {
    while (this.pending > 0) await this.tail;
  }
}
