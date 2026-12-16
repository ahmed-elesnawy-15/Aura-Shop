import { normalizeProductImageUrl } from './product';

describe('normalizeProductImageUrl', () => {
  it('resolves old locally stored product paths to database image endpoints', () => {
    const product = normalizeProductImageUrl({
      id: 7,
      name: 'Watch',
      description: 'A watch',
      price: 2000,
      categoryId: 1,
      imageUrl: '/products/watch.jpg',
    });

    expect(product.imageUrl).toBe(
      'http://localhost:3000/api/products/7/image',
    );
  });

  it('does not change already resolved image URLs', () => {
    const imageUrl = 'http://localhost:3000/api/products/7/image';

    const product = normalizeProductImageUrl({
      id: 7,
      name: 'Watch',
      description: 'A watch',
      price: 2000,
      categoryId: 1,
      imageUrl,
    });

    expect(product.imageUrl).toBe(imageUrl);
  });
});
