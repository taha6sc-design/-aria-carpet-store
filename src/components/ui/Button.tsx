import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant =
  | 'primary-light'
  | 'primary-dark'
  | 'outline-light'
  | 'outline-dark'
  | 'underline-light'
  | 'underline-dark';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  'primary-light':
    'bg-[#F5F3EE] text-[#080808] hover:bg-[#E7E3DA] border border-transparent',
  'primary-dark':
    'bg-[#141413] text-[#F6F5F1] hover:bg-[#2A2A27] border border-transparent',
  'outline-light':
    'bg-transparent text-[#F5F3EE] border border-[#3B3A37] hover:border-[#9C815D] hover:text-[#F5F3EE]',
  'outline-dark':
    'bg-transparent text-[#141413] border border-[#C9C3B8] hover:border-[#141413]',
  'underline-light':
    'bg-transparent text-[#E6E2DA] border-b border-[#5E5950] hover:border-[#F5F3EE] hover:text-[#F5F3EE] px-0 py-2',
  'underline-dark':
    'bg-transparent text-[#141413] border-b border-[#B9B3A7] hover:border-[#141413] px-0 py-2',
};

const BASE_CLASSES =
  'inline-flex min-h-[44px] items-center justify-center gap-2 text-sm font-medium whitespace-nowrap shrink-0 transition-[color,background-color,border-color,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.985] cursor-pointer';

interface BaseProps {
  variant?: ButtonVariant;
  children: ReactNode;
  className?: string;
}

type ButtonAsButton = BaseProps &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    href?: undefined;
  };

type ButtonAsAnchor = BaseProps &
  AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
  };

export function Button({
  variant = 'primary-light',
  children,
  className = '',
  ...props
}: ButtonAsButton | ButtonAsAnchor) {
  const isUnderline = variant.startsWith('underline');
  const paddingClasses = isUnderline ? '' : 'px-6 py-3';
  const classes = `${BASE_CLASSES} ${paddingClasses} ${VARIANT_CLASSES[variant]} ${className}`;

  if ('href' in props && props.href !== undefined) {
    return (
      <a className={classes} {...(props as AnchorHTMLAttributes<HTMLAnchorElement>)}>
        {children}
      </a>
    );
  }

  return (
    <button
      type={(props as ButtonHTMLAttributes<HTMLButtonElement>).type ?? 'button'}
      className={classes}
      {...(props as ButtonHTMLAttributes<HTMLButtonElement>)}
    >
      {children}
    </button>
  );
}
