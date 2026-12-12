const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const isAddr = (s: string) => B58.test(s);
