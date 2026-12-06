import type { StatusKind } from '../../components/ui';
import type { UserInfo } from '../../context/AuthContext';

export interface MemberStatusInfo {
  kind: StatusKind;
  labelKey: string;
  daysLeft?: number;
}

/**
 * Pure status resolver shared between list rows, desktop table, and member profile header.
 */
export function resolveMemberStatus(input: {
  status?: string;
  days_left?: number;
  valid_today?: boolean;
  due?: number;
}): MemberStatusInfo {
  const raw = input.status || 'expired';
  if (raw === 'frozen') {
    return { kind: 'frozen', labelKey: 'status.frozen' };
  }
  if (raw === 'inactive') {
    return { kind: 'frozen', labelKey: 'common.inactive' };
  }
  if (raw === 'expired') {
    return { kind: 'expired', labelKey: 'status.expired' };
  }
  if (typeof input.days_left === 'number' && input.valid_today && input.days_left >= 0 && input.days_left <= 7) {
    return { kind: 'ending', labelKey: 'members.days_left_label', daysLeft: input.days_left };
  }
  if (input.valid_today || raw === 'active') {
    return { kind: 'active', labelKey: 'status.active' };
  }
  return { kind: 'expired', labelKey: 'status.expired' };
}

export function hasMemberPermission(user: UserInfo | null, permission: string): boolean {
  if (!user) return false;
  if (user.role === 'super_admin' || user.role === 'gym_owner') return true;
  const list = user.permissions ?? [];
  return list.includes('*') || list.includes(permission);
}

/**
 * Client-side resize on canvas to <= 512px WebP (0.8 quality, fallback JPEG) to minimize upload KB.
 */
export async function resizeImageForUpload(file: File): Promise<{ blob: Blob; filename: string }> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { blob: file, filename: file.name || 'photo.jpg' };
  }

  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      try {
        const maxSide = 512;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height, 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve({ blob: file, filename: file.name || 'photo.jpg' });
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (webpBlob) => {
            if (webpBlob && webpBlob.type === 'image/webp' && webpBlob.size > 0) {
              URL.revokeObjectURL(url);
              resolve({ blob: webpBlob, filename: 'photo.webp' });
              return;
            }
            canvas.toBlob(
              (jpegBlob) => {
                URL.revokeObjectURL(url);
                resolve({
                  blob: jpegBlob && jpegBlob.size > 0 ? jpegBlob : file,
                  filename: 'photo.jpg',
                });
              },
              'image/jpeg',
              0.8,
            );
          },
          'image/webp',
          0.8,
        );
      } catch {
        URL.revokeObjectURL(url);
        resolve({ blob: file, filename: file.name || 'photo.jpg' });
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ blob: file, filename: file.name || 'photo.jpg' });
    };

    img.src = url;
  });
}

export function getMemberInitials(firstName?: string | null, lastName?: string | null, fullName?: string | null): string {
  const f = (firstName || '').trim();
  const l = (lastName || '').trim();
  if (f) return `${f[0]}${l ? l[0] : ''}`.toUpperCase();
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0]?.[0] || 'M').toUpperCase();
}
