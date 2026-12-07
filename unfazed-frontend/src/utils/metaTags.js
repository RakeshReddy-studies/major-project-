/**
 * Updates document title and Open Graph meta tags for shareable branded links.
 */
export function setOpenGraphTags({ title, description, url }) {
  if (title) document.title = title;

  const setMeta = (attr, key, value) => {
    if (!value) return;
    let tag = document.querySelector(`meta[${attr}="${key}"]`);
    if (!tag) {
      tag = document.createElement('meta');
      tag.setAttribute(attr, key);
      document.head.appendChild(tag);
    }
    tag.setAttribute('content', value);
  };

  setMeta('name', 'description', description);
  setMeta('property', 'og:title', title);
  setMeta('property', 'og:description', description);
  setMeta('property', 'og:url', url || window.location.href);
}
