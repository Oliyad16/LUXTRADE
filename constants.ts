import { Instrument } from "./types";

export const INSTRUMENTS: Instrument[] = [
  { symbol: 'EURUSD', type: 'FOREX', contractSize: 100000, pipSize: 0.0001 },
  { symbol: 'GBPUSD', type: 'FOREX', contractSize: 100000, pipSize: 0.0001 },
  { symbol: 'USDJPY', type: 'FOREX', contractSize: 100000, pipSize: 0.01 },
  // Updated Indices to Contract Size 100. 
  // Math: 0.01 Lots * 100 Contract * 1 Point = $1.00 per point movement.
  { symbol: 'US30', type: 'INDEX', contractSize: 100, pipSize: 1 }, 
  { symbol: 'NAS100', type: 'INDEX', contractSize: 100, pipSize: 1 },
  { symbol: 'SPX500', type: 'INDEX', contractSize: 100, pipSize: 1 },
  { symbol: 'XAUUSD', type: 'METAL', contractSize: 100, pipSize: 0.01 }, // Gold
  { symbol: 'BTCUSD', type: 'CRYPTO', contractSize: 1, pipSize: 1 },
];

export const MOCK_TRADES_INITIAL = [
  // Some initial data to make the UI look good immediately
];