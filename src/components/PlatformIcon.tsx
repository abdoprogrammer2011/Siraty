import React from 'react';
import {
  Briefcase,
  Camera,
  Code2,
  Facebook,
  Globe,
  Link2,
  Mail,
  MapPin,
  MessageCircle,
  Palette,
  Phone,
  Send,
  Smartphone,
  Video,
  Wallet,
  Youtube,
} from 'lucide-react';
import { LinkPlatform } from '../types/siraty';

interface PlatformMeta {
  icon: React.FC<{ className?: string }>;
  labelAr: string;
  labelEn: string;
  color: string;
  placeholder: string;
}

export const PLATFORM_META: Record<LinkPlatform, PlatformMeta> = {
  whatsapp: { icon: MessageCircle, labelAr: 'واتساب', labelEn: 'WhatsApp', color: '#16a34a', placeholder: 'https://wa.me/201001234567' },
  instagram: { icon: Camera, labelAr: 'إنستجرام', labelEn: 'Instagram', color: '#e11d48', placeholder: 'https://instagram.com/username' },
  tiktok: { icon: Video, labelAr: 'تيك توك', labelEn: 'TikTok', color: '#0f172a', placeholder: 'https://tiktok.com/@username' },
  facebook: { icon: Facebook, labelAr: 'فيسبوك', labelEn: 'Facebook', color: '#2563eb', placeholder: 'https://facebook.com/username' },
  linkedin: { icon: Briefcase, labelAr: 'لينكدإن', labelEn: 'LinkedIn', color: '#0369a1', placeholder: 'https://linkedin.com/in/username' },
  x: { icon: Send, labelAr: 'إكس (تويتر)', labelEn: 'X (Twitter)', color: '#18181b', placeholder: 'https://x.com/username' },
  youtube: { icon: Youtube, labelAr: 'يوتيوب', labelEn: 'YouTube', color: '#dc2626', placeholder: 'https://youtube.com/@channel' },
  github: { icon: Code2, labelAr: 'GitHub', labelEn: 'GitHub', color: '#1e293b', placeholder: 'https://github.com/username' },
  behance: { icon: Palette, labelAr: 'Behance', labelEn: 'Behance', color: '#1d4ed8', placeholder: 'https://behance.net/username' },
  maps: { icon: MapPin, labelAr: 'خرائط جوجل', labelEn: 'Google Maps', color: '#ea580c', placeholder: 'https://maps.google.com/...' },
  instapay: { icon: Wallet, labelAr: 'InstaPay', labelEn: 'InstaPay', color: '#7c3aed', placeholder: 'https://ipn.eg/S/username/instapay' },
  vodafone_cash: { icon: Smartphone, labelAr: 'فودافون كاش', labelEn: 'Vodafone Cash', color: '#dc2626', placeholder: 'tel:01001234567' },
  telegram: { icon: Send, labelAr: 'تيليجرام', labelEn: 'Telegram', color: '#0284c7', placeholder: 'https://t.me/username' },
  website: { icon: Globe, labelAr: 'موقع شخصي', labelEn: 'Website', color: '#059669', placeholder: 'https://yoursite.com' },
  email: { icon: Mail, labelAr: 'إيميل', labelEn: 'Email', color: '#475569', placeholder: 'mailto:you@email.com' },
  phone: { icon: Phone, labelAr: 'اتصال هاتفي', labelEn: 'Phone', color: '#0d9488', placeholder: 'tel:+201001234567' },
};

export const PlatformIcon: React.FC<{ platform: LinkPlatform; className?: string }> = ({
  platform,
  className = 'h-5 w-5',
}) => {
  const Icon = PLATFORM_META[platform]?.icon ?? Link2;
  return <Icon className={className} aria-hidden="true" />;
};
