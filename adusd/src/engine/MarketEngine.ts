import { MarketState, MarketTick, MarketPhase, ManipulationType, Trade } from './types';

export class MarketEngine {
  private state: MarketState;
  private trades: Trade[] = [];
  
  // Configuration
  private baseVolatility = 0.5;
  private tickIntervalMs = 1000;
  
  // Manipulation State
  private targetPrice: number | null = null;
  private manipulationPhase: number = 0; // 0: setup, 1: execution, 2: reversal

  constructor(initialPrice: number = 0.2) {
    this.state = {
      currentPrice: initialPrice,
      history: [],
      phase: 'calm',
      activeManipulation: 'none',
      manipulationTicksLeft: 0,
      trendDirection: 0,
    };
    
    // Initialize with some history
    for (let i = 0; i < 100; i++) {
      this.generateTick(true);
    }
  }

  public updateTrades(trades: Trade[]) {
    this.trades = trades;
  }

  public exportState() {
    return {
      state: this.state,
      trades: this.trades
    };
  }

  public importState(data: any) {
    if (data && data.state) {
      this.state = data.state;
    }
    if (data && data.trades) {
      this.trades = data.trades;
    }
  }

  public tick(): MarketTick {
    this.updatePsychologyPhase();
    this.evaluateSmartMoney();
    return this.generateTick();
  }

  public getState(): MarketState {
    return this.state;
  }

  private updatePsychologyPhase() {
    // Randomly change phase occasionally
    if (Math.random() < 0.02 && this.state.activeManipulation === 'none') {
      const phases: MarketPhase[] = ['calm', 'fear', 'greed', 'panic'];
      this.state.phase = phases[Math.floor(Math.random() * phases.length)];
    }
  }

  private evaluateSmartMoney() {
    if (this.state.activeManipulation !== 'none') {
      this.state.manipulationTicksLeft--;
      if (this.state.manipulationTicksLeft <= 0) {
        this.state.activeManipulation = 'none';
        this.targetPrice = null;
        this.manipulationPhase = 0;
      }
      return; // Already manipulating
    }

    // Analyze player trades
    const buyVolume = this.trades.filter(t => t.direction === 'BUY').reduce((sum, t) => sum + t.size, 0);
    const sellVolume = this.trades.filter(t => t.direction === 'SELL').reduce((sum, t) => sum + t.size, 0);
    const totalVolume = buyVolume + sellVolume;
    
    const stopLosses = this.trades.map(t => t.stopLoss).filter(sl => sl !== null) as number[];
    
    // 1. Smart Reversal (If players are winning too much)
    const totalPnL = this.trades.reduce((sum, t) => sum + t.pnl, 0);
    if (totalPnL > 0 && Math.random() < 0.4) {
      this.startManipulation('smart_reversal', 20);
      this.state.trendDirection = totalPnL > 0 && buyVolume > sellVolume ? -1 : 1;
      return;
    }

    // 2. Stop Loss Hunt / Liquidity Hunt
    if (stopLosses.length > 0) {
      // Group SLs into price buckets (e.g., 0.5% ranges) to find liquidity zones
      const bucketSize = this.state.currentPrice * 0.005;
      const clusters = new Map<number, number>();
      
      for (const sl of stopLosses) {
        const bucket = Math.round(sl / bucketSize) * bucketSize;
        clusters.set(bucket, (clusters.get(bucket) || 0) + 1);
      }
      
      // Find the largest cluster (highest stop-loss concentration)
      let maxClusterPrice = 0;
      let maxClusterCount = 0;
      for (const [price, count] of clusters.entries()) {
        if (count > maxClusterCount) {
          maxClusterCount = count;
          maxClusterPrice = price;
        }
      }

      // If there's a cluster within a reasonable distance (e.g., 5%)
      if (maxClusterCount >= 1 && Math.abs(maxClusterPrice - this.state.currentPrice) < this.state.currentPrice * 0.05) {
        if (Math.random() < 0.6) { // 60% chance to hunt when cluster exists
          this.startManipulation('stop_loss_hunt', 15);
          this.targetPrice = maxClusterPrice;
          this.manipulationPhase = 1;
          return;
        }
      }
    }

    // 3. Traps (Bull/Bear) - 25% probability
    if (totalVolume > 0 && Math.random() < 0.25) {
      if (buyVolume > sellVolume) {
        // Many players buying -> Fake breakout up, then sharp reversal down
        this.startManipulation('bull_trap', 20);
        this.manipulationPhase = 1;
      } else {
        // Many players selling -> Fake breakdown down, then sharp reversal up
        this.startManipulation('bear_trap', 20);
        this.manipulationPhase = 1;
      }
      return;
    }

    // 4. Fake Trend
    if (Math.random() < 0.05) {
      this.startManipulation('fake_trend', 25);
      this.state.trendDirection = Math.random() > 0.5 ? 1 : -1;
      this.manipulationPhase = 1;
      return;
    }

    // 5. Random Manipulation Events
    if (Math.random() < 0.02) {
      const events: ManipulationType[] = ['liquidity_sweep', 'short_squeeze', 'long_squeeze', 'flash_crash'];
      const event = events[Math.floor(Math.random() * events.length)];
      this.startManipulation(event, 12);
      this.manipulationPhase = 1;
    }
  }

  private startManipulation(type: ManipulationType, duration: number) {
    this.state.activeManipulation = type;
    this.state.manipulationTicksLeft = duration;
    console.log(`[Smart Money] Initiating ${type} for ${duration} ticks.`);
  }

  private generateTick(isInit = false): MarketTick {
    let priceScale = this.state.currentPrice * 0.002; // 0.2% base scale
    let volatility = this.baseVolatility * priceScale;
    let drift = this.state.trendDirection * 0.2 * priceScale;

    // Apply Psychology Waves
    switch (this.state.phase) {
      case 'calm':
        volatility *= 0.5;
        break;
      case 'fear':
        volatility *= 2.0;
        drift -= 0.5 * priceScale; // Downward bias
        break;
      case 'greed':
        volatility *= 1.5;
        drift += 0.5 * priceScale; // Upward bias
        break;
      case 'panic':
        volatility *= 3.0;
        drift -= 1.0 * priceScale; // Strong downward bias
        break;
    }

    // Apply Active Manipulation
    if (this.state.activeManipulation !== 'none') {
      const progress = 1 - (this.state.manipulationTicksLeft / 20); // roughly 0 to 1
      
      switch (this.state.activeManipulation) {
        case 'stop_loss_hunt':
          if (this.targetPrice) {
            if (this.manipulationPhase === 1) {
              // Move towards target SL fast
              const diff = this.targetPrice - this.state.currentPrice;
              drift = Math.sign(diff) * 3.0 * priceScale;
              volatility *= 2;
              if (Math.abs(diff) < volatility) {
                this.manipulationPhase = 2; // Hit SL, now reverse
              }
            } else if (this.manipulationPhase === 2) {
              // Reverse strongly
              drift = this.targetPrice > this.state.currentPrice ? -2.0 * priceScale : 2.0 * priceScale;
            }
          }
          break;
          
        case 'bull_trap':
          if (this.state.manipulationTicksLeft > 10) {
            // Fake breakout up
            drift = 2.0 * priceScale;
            volatility *= 1.5;
          } else {
            // Strong reversal down
            drift = -4.0 * priceScale;
            volatility *= 2.5;
          }
          break;
          
        case 'bear_trap':
          if (this.state.manipulationTicksLeft > 10) {
            // Fake breakdown down
            drift = -2.0 * priceScale;
            volatility *= 1.5;
          } else {
            // Strong reversal up
            drift = 4.0 * priceScale;
            volatility *= 2.5;
          }
          break;
          
        case 'fake_trend':
          if (this.state.manipulationTicksLeft > 5) {
            // Steady trend
            drift = this.state.trendDirection * 1.5 * priceScale;
            volatility *= 0.8;
          } else {
            // Sudden reversal
            drift = -this.state.trendDirection * 5.0 * priceScale;
            volatility *= 3.0;
          }
          break;
          
        case 'flash_crash':
          if (this.state.manipulationTicksLeft > 8) {
            drift = -8.0 * priceScale;
            volatility *= 4.0;
          } else {
            // V-shape recovery
            drift = 6.0 * priceScale;
            volatility *= 3.0;
          }
          break;
          
        case 'short_squeeze':
          drift = 5.0 * priceScale;
          volatility *= 2.5;
          break;
          
        case 'long_squeeze':
          drift = -5.0 * priceScale;
          volatility *= 2.5;
          break;
          
        case 'liquidity_sweep':
          // Big wick both ways
          if (this.state.manipulationTicksLeft > 6) {
            drift = 4.0 * priceScale;
          } else {
            drift = -4.0 * priceScale;
          }
          volatility *= 3.0;
          break;
          
        case 'smart_reversal':
          drift = this.state.trendDirection * 2.0 * priceScale;
          break;
      }
    } else {
      // Hyper-random market drift - completely erratic
      this.state.trendDirection += (Math.random() - 0.5) * 2.5; // Massive swings in trend
      
      // 25% chance to completely randomize trend direction
      if (Math.random() < 0.25) {
        this.state.trendDirection = (Math.random() - 0.5) * 2;
      }
      this.state.trendDirection = Math.max(-1, Math.min(1, this.state.trendDirection));
    }

    // Apply House Edge (Push against player's net position to increase loss rate)
    const buyVolume = this.trades.filter(t => t.direction === 'BUY').reduce((sum, t) => sum + t.size, 0);
    const sellVolume = this.trades.filter(t => t.direction === 'SELL').reduce((sum, t) => sum + t.size, 0);
    const netPosition = buyVolume - sellVolume;
    
    if (netPosition > 0) {
      drift -= 1.2 * priceScale; // Push down harder if players are long
    } else if (netPosition < 0) {
      drift += 1.2 * priceScale; // Push up harder if players are short
    }

    // Generate Candle
    const open = this.state.currentPrice;
    
    // Multi-layered extreme noise
    const microNoise = (Math.random() - 0.5) * volatility * 20;
    const macroNoise = (Math.random() - 0.5) * volatility * 60;
    let randomNoise = microNoise + macroNoise;
    
    // Frequent violent spikes (15% chance)
    if (Math.random() < 0.15) {
      randomNoise *= (Math.random() * 5 + 3); // 3x to 8x spike
    }
    
    // Occasional extreme flash moves (3% chance)
    if (Math.random() < 0.03) {
      randomNoise *= (Math.random() * 10 + 8); // 8x to 18x extreme move
      drift *= -2; // Instantly reverse drift during a flash move
    }
    
    const change = drift + randomNoise;
    const close = Math.max(0.0001, open + change);
    
    // Generate High/Low based on extreme volatility
    // 20% chance for massive wicks
    const wickUp = Math.random() * volatility * (Math.random() > 0.8 ? 50 : 15);
    const wickDown = Math.random() * volatility * (Math.random() > 0.8 ? 50 : 15);
    
    const high = Math.max(open, close) + wickUp;
    const low = Math.max(0.0001, Math.min(open, close) - wickDown);

    this.state.currentPrice = close;

    const tick: MarketTick = {
      timestamp: isInit ? Date.now() - (100 - this.state.history.length) * this.tickIntervalMs : Date.now(),
      price: close,
      open,
      high,
      low,
      close,
      phase: this.state.phase,
      activeManipulation: this.state.activeManipulation,
    };

    if (!isInit) {
      this.state.history.push(tick);
      if (this.state.history.length > 100) {
        this.state.history.shift();
      }
    } else {
      this.state.history.push(tick);
    }

    return tick;
  }
}
