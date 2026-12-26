import "react";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "media-controller": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement> & { audio?: boolean }, HTMLElement>;
      "media-control-bar": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
      "media-play-button": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
      "media-seek-backward-button": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement> & { seekoffset?: string | number }, HTMLElement>;
      "media-seek-forward-button": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement> & { seekoffset?: string | number }, HTMLElement>;
      "media-time-range": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
      "media-time-display": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement> & { showduration?: boolean }, HTMLElement>;
      "media-mute-button": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
      "media-volume-range": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
      "media-pip-button": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
      "media-fullscreen-button": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
    }
  }
}
