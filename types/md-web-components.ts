import type React from 'react';

type MdButtonProps = React.DetailedHTMLProps<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  HTMLButtonElement
> & {
  trailingIcon?: boolean;
  hasIcon?: boolean;
  [key: string]: unknown;
};

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'md-filled-button': MdButtonProps;
      'md-text-button': MdButtonProps;
      'md-outlined-button': MdButtonProps;
    }
  }
}

declare module 'react' {
  interface SVGAttributes<T> {
    slot?: string;
  }
}

export {};

