/** `?workload=heavy` makes every test about ten times bigger and the interpreters then take 3 to 9 minutes. */
export const heavy = new URLSearchParams(location.search).get('workload') === 'heavy';
