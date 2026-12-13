import Decimal from "decimal.js";

Decimal.set({ precision: 50, rounding: Decimal.ROUND_HALF_UP });

export type Method = "FIFO" | "SPECID";

/** A lot is a slice of one mint acquired in one wallet at one moment. Units are exact raw integers. */
export type Lot = {
  id: string;
  wallet: string;
  mint: string;
  acquiredAt: number; // unix seconds
  units: bigint;
  basisUsd: Decimal;
  source: { kind: "trade" | "receipt" | "carryover"; ref: string; valuedBy?: string; feeUsd?: string };
  /** Set when the basis is not known. Such a lot never reaches Form 8949. */
  review?: string;
};

export type Disposal = {
  id: string;
  wallet: string;
  mint: string;
  at: number;
  units: bigint;
  proceedsUsd: Decimal;
  feeUsd: Decimal;
  ref: string; // tx hash
  method: Method;
  pick?: string[]; // lot ids, only for SPECID
  /** Set when the person has not classified this outflow. Kept off Form 8949 and listed. */
  review?: string;
  /** Set for outflows that are not sales (a gift out). Units leave the lots, no gain is reported. */
  exclude?: string;
};

export type Acquisition = Omit<Lot, "id"> & { id?: string };

export type Matched = {
  disposalId: string;
  lotId: string;
  mint: string;
  wallet: string;
  units: bigint;
  basisUsd: Decimal;
  proceedsUsd: Decimal;
  acquiredAt: number;
  soldAt: number;
  term: "short" | "long";
  ref: string;
  review?: string;
  exclude?: string;
};

/** Units sold with no matching lot. Never zero-filled: surfaced to the review queue. */
export type Unmatched = { disposalId: string; wallet: string; mint: string; units: bigint; at: number; ref: string };

export type LedgerEvent =
  | { kind: "acquire"; at: number; seq: number; lot: Omit<Lot, "id"> & { id: string } }
  | { kind: "move"; at: number; seq: number; from: string; to: string | null; mint: string; units: bigint; ref: string }
  | { kind: "dispose"; at: number; seq: number; disposal: Disposal };

export type LedgerResult = {
  matched: Matched[];
  unmatched: Unmatched[];
  open: Lot[]; // lots still held after replay
};
