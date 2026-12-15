import { FacebookIcon, LinkedinIcon, XSocialIcon } from './icons.jsx';

export default function ShareButtons({ url, title, layout = 'footer' }) {
  const shareUrl = encodeURIComponent(url || window.location.href);
  const shareTitle = encodeURIComponent(title || document.title);
  const links = [
    {
      key: 'x',
      label: 'Share on X',
      href: `https://twitter.com/intent/tweet?text=${shareTitle}&url=${shareUrl}`,
      Icon: XSocialIcon,
    },
    {
      key: 'facebook',
      label: 'Share on Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`,
      Icon: FacebookIcon,
    },
    {
      key: 'linkedin',
      label: 'Share on LinkedIn',
      href: `https://www.linkedin.com/shareArticle?mini=true&url=${shareUrl}&title=${shareTitle}`,
      Icon: LinkedinIcon,
    },
  ];

  const buttonClass = layout === 'footer' ? 'share-btn share-btn-footer' : 'share-btn share-btn-inline';
  const iconClass = layout === 'footer' ? 'icon' : 'icon icon-sm';

  return (
    <div className={layout === 'footer' ? 'share-row share-row-footer' : 'share-row share-row-inline'}>
      {links.map(({ key, label, href, Icon }) => (
        <button
          key={key}
          type="button"
          className={buttonClass}
          title={label}
          aria-label={label}
          onClick={() => {
            window.open(href, 'share-window', 'width=600,height=400,noopener,noreferrer');
          }}
        >
          <Icon className={iconClass} />
        </button>
      ))}
    </div>
  );
}
