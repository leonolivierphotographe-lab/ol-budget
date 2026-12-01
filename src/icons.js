import {
  House, Bus, ShoppingCart, UtensilsCrossed, ShoppingBag, Gamepad2, Pill, Tv, Landmark, Package,
  Building2, Camera, Megaphone, ShieldCheck, Wallet, Target, Plus, Activity, ChartPie, Settings,
  ChevronLeft, ChevronRight, ChevronDown, Calendar, TrendingUp, Upload, Lock, Delete, Check, X,
  Trash2, Pencil, Lightbulb, CreditCard, Briefcase, User, Search, ArrowDownLeft, ArrowUpRight,
  Download, KeyRound, Timer, RotateCcw, Image, Sparkles, PiggyBank, Clock, FileText, Eye, EyeOff, Percent, ChartColumn, ChartLine, Trophy, LayoutDashboard,
  Car, Plane, TrainFront, Fuel, Coffee, Pizza, Beer, Shirt, Gift, Music, Film, Book, GraduationCap, Baby, Dog, Cat, Heart, Dumbbell, Smartphone, Wifi, Wrench, Hammer, Scissors, Sun, Umbrella, Zap, Droplet, Flame, Gem, Church, Cigarette, Bike, Stethoscope, Palette, Laptop, Sofa, TreePine, Ticket, PawPrint, HandCoins, Receipt, Truck, Store, Utensils, Wine, Apple, Glasses, Bed, Brush, Calculator, Mic, Popcorn, Ship, Tent, Mountain, Bitcoin,
} from 'lucide';

const N = {
  house: House, bus: Bus, cart: ShoppingCart, food: UtensilsCrossed, bag: ShoppingBag, game: Gamepad2,
  pill: Pill, tv: Tv, bank: Landmark, box: Package, building: Building2, camera: Camera, mega: Megaphone,
  shield: ShieldCheck, wallet: Wallet, target: Target, plus: Plus, activity: Activity, pie: ChartPie,
  settings: Settings, left: ChevronLeft, right: ChevronRight, down: ChevronDown, calendar: Calendar,
  trend: TrendingUp, upload: Upload, lock: Lock, del: Delete, check: Check, x: X, trash: Trash2,
  edit: Pencil, bulb: Lightbulb, card: CreditCard, pro: Briefcase, user: User, search: Search,
  in: ArrowDownLeft, out: ArrowUpRight, download: Download, key: KeyRound, timer: Timer, reset: RotateCcw,
  image: Image, spark: Sparkles, piggy: PiggyBank, clock: Clock, file: FileText, eye: Eye, eyeoff: EyeOff, percent: Percent, bars: ChartColumn, line: ChartLine, trophy: Trophy, dash: LayoutDashboard,
  'car': Car, 'plane': Plane, 'train-front': TrainFront, 'fuel': Fuel, 'coffee': Coffee, 'pizza': Pizza, 'beer': Beer, 'shirt': Shirt, 'gift': Gift, 'music': Music, 'film': Film, 'book': Book, 'graduation-cap': GraduationCap, 'baby': Baby, 'dog': Dog, 'cat': Cat, 'heart': Heart, 'dumbbell': Dumbbell, 'smartphone': Smartphone, 'wifi': Wifi, 'wrench': Wrench, 'hammer': Hammer, 'scissors': Scissors, 'sun': Sun, 'umbrella': Umbrella, 'zap': Zap, 'droplet': Droplet, 'flame': Flame, 'gem': Gem, 'church': Church, 'cigarette': Cigarette, 'bike': Bike, 'stethoscope': Stethoscope, 'palette': Palette, 'laptop': Laptop, 'sofa': Sofa, 'tree-pine': TreePine, 'ticket': Ticket, 'paw-print': PawPrint, 'hand-coins': HandCoins, 'receipt': Receipt, 'truck': Truck, 'store': Store, 'utensils': Utensils, 'wine': Wine, 'apple': Apple, 'glasses': Glasses, 'bed': Bed, 'brush': Brush, 'calculator': Calculator, 'mic': Mic, 'popcorn': Popcorn, 'ship': Ship, 'tent': Tent, 'mountain': Mountain, 'bitcoin': Bitcoin,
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

export const PICKER = ['house', 'cart', 'food', 'utensils', 'coffee', 'pizza', 'wine', 'beer', 'apple', 'car', 'bus', 'train-front', 'plane', 'bike', 'fuel', 'truck', 'ship', 'shirt', 'bag', 'gift', 'gem', 'glasses', 'brush', 'scissors', 'heart', 'pill', 'stethoscope', 'dumbbell', 'baby', 'dog', 'cat', 'paw-print', 'game', 'music', 'film', 'popcorn', 'ticket', 'mic', 'book', 'graduation-cap', 'smartphone', 'laptop', 'wifi', 'tv', 'zap', 'droplet', 'flame', 'sofa', 'bed', 'wrench', 'hammer', 'tree-pine', 'sun', 'umbrella', 'tent', 'mountain', 'church', 'cigarette', 'camera', 'mega', 'building', 'store', 'pro', 'bank', 'piggy', 'card', 'wallet', 'hand-coins', 'receipt', 'calculator', 'percent', 'bitcoin', 'shield', 'box', 'spark'];
