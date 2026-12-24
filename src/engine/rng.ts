// Seedbarer RNG für deterministisches Gameplay

export class SeededRNG {
  private seed: number;

  constructor(seed: number = Date.now()) {
    this.seed = seed;
  }

  next(): number {
    // Park-Miller LCG
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed - 1) / 2147483646; // [0, 1)
  }

  nextInt(max: number): number {
    return Math.floor(this.next() * max);
  }

  nextIntRange(min: number, max: number): number {
    return min + this.nextInt(max - min + 1);
  }

  shuffle<T>(array: T[]): T[] {
    const result = [...array];
    for (let i = result.length - 1; i > 0; i--) {
      const j = this.nextInt(i + 1);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  getSeed(): number {
    return this.seed;
  }

  static createFromSeed(seed: number): SeededRNG {
    return new SeededRNG(seed);
  }
}
