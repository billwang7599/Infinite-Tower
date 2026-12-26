/**
 * Readies a scene's shaders a few a frame (asking a mesh if it's ready compiles its material), so a first fight's
 * compiles are spread over black frames. Firefox compiles in the frame (no KHR_parallel_shader_compile), so all at
 * once is one long stall.
 */
export interface Warmable {
  isReady(completeCheck: boolean): boolean;
}

export class ShaderWarmer {
  private parts: readonly Warmable[] = [];
  private next = 0;
  /** Asked, not ready yet: asked again each step. */
  private waiting: Warmable[] = [];
  done = true;

  /** `now`: as performance.now(). */
  constructor(private readonly now: () => number = () => performance.now()) {}

  reset(parts: readonly Warmable[]): void {
    this.parts = parts;
    this.next = 0;
    this.waiting = [];
    this.done = false;
  }

  /** Asks parts until `budgetMs` is spent (one at least); true once every part is ready. */
  step(budgetMs: number): boolean {
    if (this.done) return true;
    const start = this.now();
    this.waiting = this.waiting.filter((p) => !p.isReady(true));
    let asked = 0;
    while (this.next < this.parts.length && (asked === 0 || this.now() - start < budgetMs)) {
      const part = this.parts[this.next++]!;
      asked++;
      if (!part.isReady(true)) this.waiting.push(part);
    }
    this.done = this.next >= this.parts.length && this.waiting.length === 0;
    return this.done;
  }
}
