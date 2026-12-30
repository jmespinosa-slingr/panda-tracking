import { DevApi } from './devApi';

/** Removes entries and discards tasks left by the tests. Runs before them, in case a previous run was interrupted, and after. */
export default async function cleanup(): Promise<void> {
    await (await DevApi.signIn()).removeAll();
}
