import { DEFAULT_SETTINGS, type Trader } from '../types/trading'
import { SEED_CASH } from './seedTrades'

const NICKNAMES = [
  'Trader A',
  'Trader B',
  'Trader C',
  'CryptoRaj',
  'MoonMia',
  'SatoshiSam',
  'BlockBella',
  'HodlHank',
  'AltcoinAnna',
  'DipDan',
  'WhaleWendy',
  'ChartChad',
  'TokenTina',
  'BullBen',
  'BearBella',
  'CoinCarl',
  'LedgerLily',
  'GweiGus',
  'PumpPriya',
  'StakeSid',
  'NodeNina',
  'HashHari',
  'FomoFay',
  'DegenDev',
  'SwingSara',
]

const JOIN_START = Date.UTC(2026, 0, 1)
const ONE_DAY = 24 * 60 * 60 * 1000

const seedList: Trader[] = NICKNAMES.map((nickname, index) => {
  const username = nickname.toLowerCase().replace(' ', '_')
  return {
    id: `demo-${index + 1}`,
    username,
    password: 'demo123',
    nickname,
    joinedAt: JOIN_START + index * ONE_DAY,
    cash: SEED_CASH[`demo-${index + 1}`] ?? 10000,
    resetCount: 0,
    isDemo: true,
    settings: { ...DEFAULT_SETTINGS },
    watchlist: []
  }
})

export const SEED_TRADERS: Record<string, Trader> = Object.fromEntries(
  seedList.map((trader) => [trader.id, trader]),
)