/** Whether two objects or arrays have the same fields with identical values. */
export function isShallowEqual(a: object, b: object): boolean {
    const [left, right] = [Object.entries(a), new Map(Object.entries(b))];
    return left.length === right.size && left.every(([key, value]) => right.has(key) && Object.is(value, right.get(key)));
}
