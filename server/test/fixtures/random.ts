/** Chance for tests: seeded, so a test that plays many ticks on a real region always plays the same way. */
import { seededRandom } from "@infinite-tower/shared";

const realRandom = Math.random;

/** The seed comes from TEST_SEED when set, to replay a run or try many. */
export const TEST_SEED = Number(process.env.TEST_SEED ?? 1);

/** A seeded source; a test that mocks Math.random gets its mock instead, so the outcome it picked still holds. */
export function testRandom(seed = TEST_SEED): () => number {
  const seeded = seededRandom(seed);
  return () => (Math.random === realRandom ? seeded() : Math.random());
}
