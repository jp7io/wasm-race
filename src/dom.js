export function element(tag, { dataset = {}, ...properties } = {}, children = []) {
  const node = Object.assign(document.createElement(tag), properties);
  Object.assign(node.dataset, dataset);
  node.append(...children);
  return node;
}
