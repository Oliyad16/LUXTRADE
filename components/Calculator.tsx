import React, { useState, useEffect } from 'react';
import { INSTRUMENTS } from '../constants';
import { Instrument, AccountSettings } from '../types';
import { DollarSign, Percent, ArrowUpCircle, ArrowDownCircle, Crosshair, Lock, Target, Square, CheckSquare } from 'lucide-react';

interface CalculatorProps {
  settings: AccountSettings;
}

type CalcMode = 'FIXED_RISK' | 'FIXED_LOTS';

const Calculator: React.FC<CalculatorProps> = ({ settings }) => {
  // --- STATE ---
  const [instrument, setInstrument] = useState<Instrument>(INSTRUMENTS[0]);
  const [direction, setDirection] = useState<'BUY' | 'SELL'>('SELL');
  
  // Calculation Mode (Determines what changes when SL Distance changes)
  const [calcMode, setCalcMode] = useState<CalcMode>('FIXED_RISK');

  // Core Inputs
  const [balance, setBalance] = useState<number>(settings.balance);
  const [lotSize, setLotSize] = useState<number>(0);
  const [riskAmount, setRiskAmount] = useState<number>(0);
  const [riskPercent, setRiskPercent] = useState<number>(1); // Default 1%

  // Price Inputs
  const [entryPrice, setEntryPrice] = useState<number>(0);
  
  // Stop Loss
  const [slEnabled, setSlEnabled] = useState(true);
  const [slPrice, setSlPrice] = useState<number>(0);
  const [slDistance, setSlDistance] = useState<number>(0);

  // Take Profit
  const [tpEnabled, setTpEnabled] = useState(true);
  const [tpPrice, setTpPrice] = useState<number>(0);
  const [tpDistance, setTpDistance] = useState<number>(0);

  // Outputs
  const [rewardAmount, setRewardAmount] = useState<number>(0);
  const [rrRatio, setRrRatio] = useState<number>(0);

  // Helpers
  const isIndex = instrument.type === 'INDEX';
  const unitLabel = isIndex ? 'Pts' : 'Pips';
  const pricePrecision = instrument.pipSize === 0.01 || instrument.pipSize === 1 ? 2 : 5;

  // --- INITIALIZATION ---
  useEffect(() => {
    // Set default entry price if empty or switching types
    // We set realistic defaults so the calculator isn't empty on switch
    if (instrument.symbol === 'EURUSD') setEntryPrice(1.0850);
    else if (instrument.symbol === 'US30') setEntryPrice(34500);
    else if (instrument.symbol === 'NAS100') setEntryPrice(20500); // Updated default
    else if (instrument.symbol === 'SPX500') setEntryPrice(5800);   // Updated default
    else if (instrument.symbol === 'XAUUSD') setEntryPrice(2025);
    else setEntryPrice(0);

    // Set default SL distance
    const defaultSl = isIndex ? 50 : 20;
    setSlDistance(defaultSl);
    
    // Trigger initial calc based on default risk %
    calculateFromRiskPercent(1, defaultSl, settings.balance);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instrument]);

  // --- CALCULATION ENGINES ---

  const getValuePerUnit = () => {
    // Determine Value per Lot per Unit (Pip or Point)
    if (instrument.type === 'FOREX') {
       // Standard Lot (100k) * Pip (0.0001) = 10.
       // Adjust for JPY.
       if (instrument.symbol.includes('JPY')) return 6.80; // Approx
       return 10;
    }
    if (instrument.symbol === 'XAUUSD') return 1; // 100oz * 0.01 = 1
    
    // Indices (ContractSize * PointSize)
    // NAS100: 100 Contract * 1 Point = 100.
    // This means 1.0 Lot = $100 per point.
    // Therefore 0.01 Lot = $1 per point.
    return instrument.contractSize; 
  };

  // 1. User types Risk %
  const calculateFromRiskPercent = (pct: number, dist: number, bal: number) => {
      const risk$ = bal * (pct / 100);
      setRiskPercent(pct);
      setRiskAmount(risk$);
      
      if (dist > 0) {
          const valPerUnit = getValuePerUnit();
          const lots = risk$ / (dist * valPerUnit);
          setLotSize(Number(lots.toFixed(2)));
      } else {
          setLotSize(0);
      }
  };

  // 2. User types Risk $
  const calculateFromRiskAmount = (amt: number, dist: number, bal: number) => {
      setRiskAmount(amt);
      setRiskPercent(Number(((amt / bal) * 100).toFixed(2)));

      if (dist > 0) {
          const valPerUnit = getValuePerUnit();
          const lots = amt / (dist * valPerUnit);
          setLotSize(Number(lots.toFixed(2)));
      }
  };

  // 3. User types Lot Size
  const calculateFromLots = (lots: number, dist: number, bal: number) => {
      setLotSize(lots);
      if (dist > 0) {
          const valPerUnit = getValuePerUnit();
          const risk$ = lots * dist * valPerUnit;
          setRiskAmount(Number(risk$.toFixed(2)));
          setRiskPercent(Number(((risk$ / bal) * 100).toFixed(2)));
      }
  };

  // --- HANDLERS ---

  const handleRiskPercentChange = (val: number) => {
      setCalcMode('FIXED_RISK');
      calculateFromRiskPercent(val, slDistance, balance);
  };

  const handleRiskAmountChange = (val: number) => {
      setCalcMode('FIXED_RISK');
      calculateFromRiskAmount(val, slDistance, balance);
  };

  const handleLotSizeChange = (val: number) => {
      setCalcMode('FIXED_LOTS');
      calculateFromLots(val, slDistance, balance);
  };

  const handleBalanceChange = (val: number) => {
      setBalance(val);
      // If balance changes, maintain Risk % (standard behavior)
      calculateFromRiskPercent(riskPercent, slDistance, val);
  };

  // Price & Distance Handlers (Bi-directional)
  const handleSlDistChange = (dist: number) => {
      setSlDistance(dist);
      // Update Price Display
      if (entryPrice > 0) {
          const priceDist = dist * instrument.pipSize;
          const newPrice = direction === 'BUY' ? entryPrice - priceDist : entryPrice + priceDist;
          setSlPrice(Number(newPrice.toFixed(pricePrecision)));
      }
      
      // Recalculate Risk or Lots based on Mode
      if (calcMode === 'FIXED_RISK') {
          // Keep Risk $, change Lots
          calculateFromRiskAmount(riskAmount, dist, balance);
      } else {
          // Keep Lots, change Risk $
          calculateFromLots(lotSize, dist, balance);
      }
  };

  const handleSlPriceChange = (price: number) => {
      setSlPrice(price);
      if (entryPrice > 0) {
          const dist = Math.abs(entryPrice - price) / instrument.pipSize;
          const cleanDist = Number(dist.toFixed(1));
          setSlDistance(cleanDist);

          // Recalculate Risk or Lots based on Mode
          if (calcMode === 'FIXED_RISK') {
            calculateFromRiskAmount(riskAmount, cleanDist, balance);
          } else {
            calculateFromLots(lotSize, cleanDist, balance);
          }
      }
  };

  // When Entry Price moves, update SL/TP Prices (maintain distances)
  const handleEntryPriceChange = (price: number) => {
      setEntryPrice(price);
      if (price > 0 && slDistance > 0) {
          const slPriceDist = slDistance * instrument.pipSize;
          const newSlPrice = direction === 'BUY' ? price - slPriceDist : price + slPriceDist;
          setSlPrice(Number(newSlPrice.toFixed(pricePrecision)));
      }
      if (price > 0 && tpDistance > 0) {
          const tpPriceDist = tpDistance * instrument.pipSize;
          const newTpPrice = direction === 'BUY' ? price + tpPriceDist : price - tpPriceDist;
          setTpPrice(Number(newTpPrice.toFixed(pricePrecision)));
      }
  };

  // TP Handlers (Just updates Reward, doesn't affect Risk/Lots)
  const handleTpDistChange = (dist: number) => {
      setTpDistance(dist);
      if (entryPrice > 0) {
          const priceDist = dist * instrument.pipSize;
          const newPrice = direction === 'BUY' ? entryPrice + priceDist : entryPrice - priceDist;
          setTpPrice(Number(newPrice.toFixed(pricePrecision)));
      }
  };

  const handleTpPriceChange = (price: number) => {
      setTpPrice(price);
      if (entryPrice > 0) {
          const dist = Math.abs(entryPrice - price) / instrument.pipSize;
          setTpDistance(Number(dist.toFixed(1)));
      }
  };

  // Direction Toggle
  useEffect(() => {
    // When flipping direction, recalculate prices from distances
    if (entryPrice > 0) {
        const slPriceDist = slDistance * instrument.pipSize;
        const tpPriceDist = tpDistance * instrument.pipSize;
        if (direction === 'BUY') {
            setSlPrice(Number((entryPrice - slPriceDist).toFixed(pricePrecision)));
            setTpPrice(Number((entryPrice + tpPriceDist).toFixed(pricePrecision)));
        } else {
            setSlPrice(Number((entryPrice + slPriceDist).toFixed(pricePrecision)));
            setTpPrice(Number((entryPrice - tpPriceDist).toFixed(pricePrecision)));
        }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [direction]);

  // Reward Calculation Effect
  useEffect(() => {
      if (tpDistance > 0 && lotSize > 0) {
          const valPerUnit = getValuePerUnit();
          const reward = lotSize * tpDistance * valPerUnit;
          setRewardAmount(Number(reward.toFixed(2)));
          if (riskAmount > 0) {
            setRrRatio(Number((reward / riskAmount).toFixed(2)));
          }
      } else {
          setRewardAmount(0);
          setRrRatio(0);
      }
  }, [tpDistance, lotSize, riskAmount, instrument]);


  return (
    <div className="w-full max-w-5xl mx-auto p-4 md:p-6 animate-fade-in">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
            <div>
                 <h2 className="text-3xl font-serif text-white mb-1">Risk Calculator</h2>
                 <p className="text-slate-500 text-sm">Bi-directional position sizing.</p>
            </div>
             <div className="relative z-20">
                 <select 
                    value={instrument.symbol}
                    onChange={(e) => setInstrument(INSTRUMENTS.find(i => i.symbol === e.target.value) || INSTRUMENTS[0])}
                    className="appearance-none bg-slate-900 border border-slate-700 text-gold-400 font-bold py-2 px-6 pr-10 rounded-full text-sm outline-none focus:border-gold-500 transition-all cursor-pointer shadow-lg"
                 >
                    {INSTRUMENTS.map(i => <option key={i.symbol} value={i.symbol}>{i.symbol}</option>)}
                 </select>
             </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

            {/* --- LEFT COLUMN: CONTROLS (Cols 1-7) --- */}
            <div className="lg:col-span-7 space-y-6">

                {/* --- 2x2 CONTROL GRID --- */}
                <div className="bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-xl space-y-5">
                    
                    {/* Row 1: Balance & Lots */}
                    <div className="grid grid-cols-2 gap-5">
                        {/* Balance */}
                        <div>
                            <label className="text-[10px] uppercase text-slate-500 font-bold tracking-wider mb-2 block">Balance</label>
                            <div className="relative group">
                                <DollarSign size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600 group-focus-within:text-gold-500 transition-colors" />
                                <input 
                                    type="number" 
                                    value={balance}
                                    onChange={(e) => handleBalanceChange(Number(e.target.value))}
                                    className="w-full bg-slate-950 border border-slate-700 text-white pl-9 pr-3 py-3 rounded-xl font-bold outline-none focus:border-gold-500 transition-all shadow-inner"
                                />
                            </div>
                        </div>

                        {/* Lot Size (Input) */}
                        <div>
                            <div className="flex justify-between items-center mb-2">
                                <label className="text-[10px] uppercase text-gold-500 font-bold tracking-wider block">Lot Size</label>
                                {calcMode === 'FIXED_LOTS' && <Lock size={12} className="text-gold-500" />}
                            </div>
                            <div className="relative group">
                                <input 
                                    type="number" 
                                    value={lotSize}
                                    onChange={(e) => handleLotSizeChange(Number(e.target.value))}
                                    className={`w-full bg-slate-950 border text-white px-4 py-3 rounded-xl font-mono text-lg font-bold outline-none transition-all shadow-inner ${calcMode === 'FIXED_LOTS' ? 'border-gold-500/50 shadow-[0_0_10px_rgba(212,175,55,0.05)]' : 'border-slate-700 focus:border-gold-500'}`}
                                />
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-600 font-bold">LOTS</span>
                            </div>
                        </div>
                    </div>

                    <div className="h-px bg-slate-800 w-full" />

                    {/* Row 2: Risk $ & Risk % */}
                    <div className="grid grid-cols-2 gap-5">
                        {/* Risk $ */}
                        <div>
                            <div className="flex justify-between items-center mb-2">
                                <label className="text-[10px] uppercase text-rose-400 font-bold tracking-wider block">Risk ($)</label>
                                {calcMode === 'FIXED_RISK' && <Lock size={12} className="text-rose-500" />}
                            </div>
                            <div className="relative group">
                                <DollarSign size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600" />
                                <input 
                                    type="number" 
                                    value={riskAmount}
                                    onChange={(e) => handleRiskAmountChange(Number(e.target.value))}
                                    className={`w-full bg-slate-950 border text-rose-400 pl-9 pr-3 py-3 rounded-xl font-bold outline-none transition-all ${calcMode === 'FIXED_RISK' ? 'border-rose-500/40' : 'border-slate-700 focus:border-rose-500'}`}
                                />
                            </div>
                        </div>

                        {/* Risk % */}
                        <div>
                            <div className="flex justify-between items-center mb-2">
                                <label className="text-[10px] uppercase text-slate-500 font-bold tracking-wider block">Risk (%)</label>
                            </div>
                            <div className="relative group">
                                <Percent size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600" />
                                <input 
                                    type="number" 
                                    value={riskPercent}
                                    step="0.1"
                                    onChange={(e) => handleRiskPercentChange(Number(e.target.value))}
                                    className={`w-full bg-slate-950 border text-white pl-9 pr-3 py-3 rounded-xl font-bold outline-none transition-all ${calcMode === 'FIXED_RISK' ? 'border-rose-500/40' : 'border-slate-700 focus:border-rose-500'}`}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* --- ENTRY & DIRECTION --- */}
                <div className="bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-xl space-y-4">
                    <div className="flex items-end justify-between px-1">
                        <label className="text-[10px] uppercase text-slate-500 font-bold tracking-wider">Entry Price</label>
                        <span className="text-[10px] text-gold-500 bg-gold-500/10 px-2 py-0.5 rounded">Current Market</span>
                    </div>
                    
                    <div className="relative group">
                        <Crosshair className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600" size={18} />
                        <input 
                            type="number" 
                            value={entryPrice || ''} 
                            onChange={(e) => handleEntryPriceChange(Number(e.target.value))}
                            className="w-full bg-slate-950 border border-slate-700 text-center text-2xl font-medium text-white py-4 rounded-xl focus:ring-1 focus:ring-gold-500 focus:border-gold-500 outline-none transition-all placeholder-slate-700"
                            placeholder="0.0000"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <button
                            onClick={() => setDirection('SELL')}
                            className={`py-3 rounded-xl border transition-all duration-200 flex items-center justify-center gap-2 ${
                                direction === 'SELL' 
                                ? 'bg-rose-500/10 border-rose-500 text-rose-500 shadow-[0_0_15px_rgba(244,63,94,0.15)]' 
                                : 'bg-slate-950 border-slate-800 text-slate-500 hover:bg-slate-800 hover:border-slate-700'
                            }`}
                        >
                            <ArrowDownCircle size={18} />
                            <span className="font-bold tracking-wide">SELL</span>
                        </button>
                        <button
                            onClick={() => setDirection('BUY')}
                            className={`py-3 rounded-xl border transition-all duration-200 flex items-center justify-center gap-2 ${
                                direction === 'BUY' 
                                ? 'bg-emerald-500/10 border-emerald-500 text-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.15)]' 
                                : 'bg-slate-950 border-slate-800 text-slate-500 hover:bg-slate-800 hover:border-slate-700'
                            }`}
                        >
                            <ArrowUpCircle size={18} />
                            <span className="font-bold tracking-wide">BUY</span>
                        </button>
                    </div>
                </div>

                {/* --- SL / TP --- */}
                <div className="grid grid-cols-2 gap-4">
                    {/* STOP LOSS */}
                    <div className={`space-y-3 p-4 rounded-xl border transition-all ${slEnabled ? 'bg-slate-900 border-rose-500/30' : 'bg-slate-900 border-slate-800 opacity-50'}`}>
                        <div 
                            className="flex items-center gap-2 cursor-pointer group mb-2"
                            onClick={() => setSlEnabled(!slEnabled)}
                        >
                            {slEnabled ? <CheckSquare size={16} className="text-rose-500" /> : <Square size={16} className="text-slate-600" />}
                            <span className={`text-xs font-bold uppercase ${slEnabled ? 'text-rose-400' : 'text-slate-500'}`}>Stop Loss</span>
                        </div>

                        <div className="bg-slate-950 rounded-lg border border-slate-800 p-2 relative">
                            <span className="text-[9px] text-slate-500 absolute top-1 left-2 uppercase">Price</span>
                            <input 
                                type="number"
                                disabled={!slEnabled}
                                value={slPrice || ''}
                                onChange={(e) => handleSlPriceChange(Number(e.target.value))}
                                className="w-full bg-transparent text-right text-white font-medium outline-none pt-3 pb-0 text-sm"
                                placeholder="0.0000"
                            />
                        </div>
                        <div className="bg-slate-950 rounded-lg border border-slate-800 p-2 relative">
                            <span className="text-[9px] text-slate-500 absolute top-1 left-2 uppercase">{unitLabel}</span>
                            <input 
                                type="number"
                                disabled={!slEnabled}
                                value={slDistance || ''}
                                onChange={(e) => handleSlDistChange(Number(e.target.value))}
                                className="w-full bg-transparent text-right text-rose-300 font-medium outline-none pt-3 pb-0 text-sm"
                                placeholder="0"
                            />
                        </div>
                    </div>

                    {/* TAKE PROFIT */}
                    <div className={`space-y-3 p-4 rounded-xl border transition-all ${tpEnabled ? 'bg-slate-900 border-emerald-500/30' : 'bg-slate-900 border-slate-800 opacity-50'}`}>
                        <div 
                            className="flex items-center gap-2 cursor-pointer group mb-2"
                            onClick={() => setTpEnabled(!tpEnabled)}
                        >
                            {tpEnabled ? <CheckSquare size={16} className="text-emerald-500" /> : <Square size={16} className="text-slate-600" />}
                            <span className={`text-xs font-bold uppercase ${tpEnabled ? 'text-emerald-400' : 'text-slate-500'}`}>Take Profit</span>
                        </div>

                        <div className="bg-slate-950 rounded-lg border border-slate-800 p-2 relative">
                            <span className="text-[9px] text-slate-500 absolute top-1 left-2 uppercase">Price</span>
                            <input 
                                type="number"
                                disabled={!tpEnabled}
                                value={tpPrice || ''}
                                onChange={(e) => handleTpPriceChange(Number(e.target.value))}
                                className="w-full bg-transparent text-right text-white font-medium outline-none pt-3 pb-0 text-sm"
                                placeholder="0.0000"
                            />
                        </div>
                        <div className="bg-slate-950 rounded-lg border border-slate-800 p-2 relative">
                            <span className="text-[9px] text-slate-500 absolute top-1 left-2 uppercase">{unitLabel}</span>
                            <input 
                                type="number"
                                disabled={!tpEnabled}
                                value={tpDistance || ''}
                                onChange={(e) => handleTpDistChange(Number(e.target.value))}
                                className="w-full bg-transparent text-right text-emerald-300 font-medium outline-none pt-3 pb-0 text-sm"
                                placeholder="0"
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* --- RIGHT COLUMN: RESULTS PANEL (Cols 8-12) --- */}
            <div className="lg:col-span-5 flex flex-col h-full">
                <div className="bg-gradient-to-br from-slate-900 to-slate-950 rounded-3xl p-8 border border-slate-800 shadow-2xl relative overflow-hidden flex-1 flex flex-col">
                    {/* Decor */}
                    <div className="absolute -top-20 -right-20 w-64 h-64 bg-gold-500/5 rounded-full blur-3xl pointer-events-none"></div>
                    
                    <div className="relative z-10 mb-auto">
                        <p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-4">Position Overview</p>
                        
                        {/* BIG LOTS */}
                        <div className="mb-8">
                             <div className="flex items-baseline gap-1">
                                <span className="text-6xl md:text-7xl font-serif text-white">{lotSize}</span>
                                <span className="text-gold-500 font-bold">Lots</span>
                             </div>
                             {calcMode === 'FIXED_RISK' ? (
                                <p className="text-xs text-slate-500 mt-2">Calculated based on your risk tolerance.</p>
                             ) : (
                                <p className="text-xs text-slate-500 mt-2">Manual lot size selected.</p>
                             )}
                        </div>
                    </div>

                    <div className="relative z-10 space-y-4">
                        {/* Risk Row */}
                        <div className="flex items-center justify-between p-4 bg-rose-500/5 border border-rose-500/10 rounded-xl">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-rose-500/10 rounded-lg text-rose-500"><DollarSign size={18} /></div>
                                <div>
                                    <p className="text-[10px] uppercase text-rose-400 font-bold">Total Risk</p>
                                    <p className="text-white font-mono text-sm">Amount at stake</p>
                                </div>
                            </div>
                            <div className="text-right">
                                <p className="text-xl font-bold text-rose-500">-${riskAmount.toFixed(2)}</p>
                                <p className="text-xs text-rose-400/70">{riskPercent.toFixed(2)}%</p>
                            </div>
                        </div>

                        {/* Reward Row */}
                        <div className="flex items-center justify-between p-4 bg-emerald-500/5 border border-emerald-500/10 rounded-xl">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-500"><Target size={18} /></div>
                                <div>
                                    <p className="text-[10px] uppercase text-emerald-400 font-bold">Target Profit</p>
                                    <p className="text-white font-mono text-sm">Potential Gain</p>
                                </div>
                            </div>
                            <div className="text-right">
                                <p className={`text-xl font-bold ${rewardAmount > 0 ? 'text-emerald-500' : 'text-slate-600'}`}>
                                    {rewardAmount > 0 ? `+$${rewardAmount.toFixed(2)}` : '--'}
                                </p>
                                <p className="text-xs text-emerald-400/70">
                                    {rrRatio > 0 ? `1:${rrRatio} R:R` : ''}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="mt-8 pt-6 border-t border-slate-800/50">
                        <button className={`w-full py-4 rounded-xl font-bold uppercase tracking-wider transition-all shadow-lg ${
                            direction === 'BUY' 
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-900/20' 
                            : 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-900/20'
                        }`}>
                            Execute {direction} Trade
                        </button>
                    </div>
                </div>
            </div>

        </div>
    </div>
  );
};

export default Calculator;