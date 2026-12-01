import {
  House, Bus, ShoppingCart, UtensilsCrossed, ShoppingBag, Gamepad2, Pill, Tv, Landmark, Package,
  Building2, Camera, Megaphone, ShieldCheck, Wallet, Target, Plus, Activity, ChartPie, Settings,
  ChevronLeft, ChevronRight, ChevronDown, Calendar, TrendingUp, Upload, Lock, Delete, Check, X,
  Trash2, Pencil, Lightbulb, CreditCard, Briefcase, User, Search, ArrowDownLeft, ArrowUpRight,
  Download, KeyRound, Timer, RotateCcw, Image, Sparkles, PiggyBank, Clock, FileText, Eye, EyeOff,
} from 'lucide';

const N = {
  house: House, bus: Bus, cart: ShoppingCart, food: UtensilsCrossed, bag: ShoppingBag, game: Gamepad2,
  pill: Pill, tv: Tv, bank: Landmark, box: Package, building: Building2, camera: Camera, mega: Megaphone,
  shield: ShieldCheck, wallet: Wallet, target: Target, plus: Plus, activity: Activity, pie: ChartPie,
  settings: Settings, left: ChevronLeft, right: ChevronRight, down: ChevronDown, calendar: Calendar,
  trend: TrendingUp, upload: Upload, lock: Lock, del: Delete, check: Check, x: X, trash: Trash2,
  edit: Pencil, bulb: Lightbulb, card: CreditCard, pro: Briefcase, user: User, search: Search,
  in: ArrowDownLeft, out: ArrowUpRight, download: Download, key: KeyRound, timer: Timer, reset: RotateCcw,
  image: Image, spark: Sparkles, piggy: PiggyBank, clock: Clock, file: FileText, eye: Eye, eyeoff: EyeOff,
};

const node = ([tag, attrs, children]) =>
  `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}>${(children || []).map(node).join('')}</${tag}>`;

const cache = {};
export function icon(name, size = 20, sw = 2) {
  const key = name + size + sw;
  if (cache[key]) return cache[key];
  const def = N[name] || Package;
  const [tag, attrs, children] = def;
  return (cache[key] = node([tag, { ...attrs, width: size, height: size, 'stroke-width': sw, 'aria-hidden': 'true' }, children]));
}
