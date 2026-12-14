import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../dist/generated/prisma/client.js';
import { Role } from '../dist/generated/prisma/enums.js';
import { hashPassword } from '../dist/auth/crypto.util.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

interface SeedProductInput {
  name: string;
  slug: string;
  description: string;
  basePrice: string;
  images: string[];
  categorySlug: string;
  variants: Array<{
    sku: string;
    name: string;
    size?: string;
    color?: string;
    price: string;
    stock: number;
  }>;
}

const CATEGORIES = [
  {
    name: 'Electronics',
    slug: 'electronics',
    description: 'Audio gear, smart accessories, and everyday tech essentials.',
    imageUrl: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=800&q=80',
  },
  {
    name: 'Apparel',
    slug: 'apparel',
    description: 'Everyday essentials crafted for comfort and durability.',
    imageUrl: 'https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=800&q=80',
  },
  {
    name: 'Home & Living',
    slug: 'home-living',
    description: 'Minimalist ceramics, desk gear, and lighting for modern spaces.',
    imageUrl: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=800&q=80',
  },
];

const PRODUCTS: SeedProductInput[] = [
  {
    name: 'Studio Wireless Headphones',
    slug: 'studio-wireless-headphones',
    description:
      'Active noise-canceling over-ear headphones with 40-hour battery life and USB-C fast charging.',
    basePrice: '149.00',
    images: ['https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80'],
    categorySlug: 'electronics',
    variants: [
      { sku: 'EL-HD-BLK', name: 'Matte Black', color: 'Black', price: '149.00', stock: 18 },
      { sku: 'EL-HD-SLV', name: 'Brushed Silver', color: 'Silver', price: '159.00', stock: 4 },
    ],
  },
  {
    name: 'Compact Mechanical Keyboard',
    slug: 'compact-mechanical-keyboard',
    description:
      '75% hot-swappable mechanical keyboard with tactile switches and aluminum top frame.',
    basePrice: '119.00',
    images: ['https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=800&q=80'],
    categorySlug: 'electronics',
    variants: [
      { sku: 'EL-KB-GRY', name: 'Space Gray / Tactile', color: 'Gray', price: '119.00', stock: 12 },
      { sku: 'EL-KB-WHT', name: 'Chalk White / Linear', color: 'White', price: '119.00', stock: 7 },
    ],
  },
  {
    name: 'GaN 65W USB-C Fast Charger',
    slug: 'gan-65w-usbc-charger',
    description:
      'Dual-port GaN travel charger capable of powering laptops, tablets, and phones simultaneously.',
    basePrice: '39.00',
    images: ['https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=800&q=80'],
    categorySlug: 'electronics',
    variants: [
      { sku: 'EL-CH-65W', name: '65W Dual USB-C', color: 'Black', price: '39.00', stock: 30 },
    ],
  },
  {
    name: 'Heavyweight Organic Cotton Hoodie',
    slug: 'heavyweight-organic-cotton-hoodie',
    description:
      '420gsm French terry organic cotton hoodie with relaxed drop-shoulder fit.',
    basePrice: '68.00',
    images: ['https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=800&q=80'],
    categorySlug: 'apparel',
    variants: [
      { sku: 'AP-HD-BLK-M', name: 'Charcoal / M', size: 'M', color: 'Charcoal', price: '68.00', stock: 15 },
      { sku: 'AP-HD-BLK-L', name: 'Charcoal / L', size: 'L', color: 'Charcoal', price: '68.00', stock: 10 },
      { sku: 'AP-HD-OAT-M', name: 'Oatmeal / M', size: 'M', color: 'Oatmeal', price: '68.00', stock: 3 },
    ],
  },
  {
    name: 'Everyday Supima Crew Tee',
    slug: 'everyday-supima-crew-tee',
    description:
      'Breathable long-staple Supima cotton crew neck t-shirt pre-shrunk for a clean drape.',
    basePrice: '28.00',
    images: ['https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=80'],
    categorySlug: 'apparel',
    variants: [
      { sku: 'AP-TE-WHT-M', name: 'White / M', size: 'M', color: 'White', price: '28.00', stock: 25 },
      { sku: 'AP-TE-WHT-L', name: 'White / L', size: 'L', color: 'White', price: '28.00', stock: 20 },
      { sku: 'AP-TE-NVY-L', name: 'Navy / L', size: 'L', color: 'Navy', price: '28.00', stock: 14 },
    ],
  },
  {
    name: 'Weatherproof Commuter Backpack',
    slug: 'weatherproof-commuter-backpack',
    description:
      '22L water-resistant recycled nylon backpack with padded 16-inch laptop sleeve.',
    basePrice: '95.00',
    images: ['https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80'],
    categorySlug: 'apparel',
    variants: [
      { sku: 'AP-BP-BLK', name: 'Obsidian Black 22L', color: 'Black', price: '95.00', stock: 9 },
      { sku: 'AP-BP-OLV', name: 'Olive Moss 22L', color: 'Olive', price: '95.00', stock: 4 },
    ],
  },
  {
    name: 'Stoneware Pour-Over Coffee Set',
    slug: 'stoneware-pour-over-coffee-set',
    description:
      'Hand-glazed ceramic dripper and 500ml carafe designed for clean morning brews.',
    basePrice: '54.00',
    images: ['https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=800&q=80'],
    categorySlug: 'home-living',
    variants: [
      { sku: 'HL-CF-SND', name: 'Sandstone Glaze', color: 'Sand', price: '54.00', stock: 11 },
      { sku: 'HL-CF-SLT', name: 'Slate Matte', color: 'Slate', price: '54.00', stock: 6 },
    ],
  },
  {
    name: 'Minimalist LED Desk Lamp',
    slug: 'minimalist-led-desk-lamp',
    description:
      'Stepless dimming aluminum task lamp with warm-to-daylight color temperature control.',
    basePrice: '79.00',
    images: ['https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=800&q=80'],
    categorySlug: 'home-living',
    variants: [
      { sku: 'HL-LP-BLK', name: 'Anodized Black', color: 'Black', price: '79.00', stock: 14 },
      { sku: 'HL-LP-BRS', name: 'Warm Brass', color: 'Brass', price: '85.00', stock: 2 },
    ],
  },
];

async function main() {
  const adminEmail = (process.env.ADMIN_EMAIL ?? 'admin@meroshop.com').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD ?? 'admin1234';
  const adminName = process.env.ADMIN_NAME ?? 'System Admin';

  const passwordHash = await hashPassword(adminPassword);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: adminName,
      role: Role.ADMIN,
      isActive: true,
    },
    create: {
      email: adminEmail,
      name: adminName,
      passwordHash,
      role: Role.ADMIN,
      isActive: true,
    },
  });

  const categoryMap = new Map<string, number>();
  for (const cat of CATEGORIES) {
    const saved = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        imageUrl: cat.imageUrl,
      },
      create: cat,
    });
    categoryMap.set(cat.slug, saved.id);
  }

  let variantCount = 0;
  for (const prod of PRODUCTS) {
    const categoryId = categoryMap.get(prod.categorySlug);
    if (!categoryId) {
      throw new Error(`Missing category ${prod.categorySlug}`);
    }

    const savedProduct = await prisma.product.upsert({
      where: { slug: prod.slug },
      update: {
        name: prod.name,
        description: prod.description,
        basePrice: prod.basePrice,
        images: prod.images,
        categoryId,
        isActive: true,
      },
      create: {
        name: prod.name,
        slug: prod.slug,
        description: prod.description,
        basePrice: prod.basePrice,
        images: prod.images,
        categoryId,
        isActive: true,
      },
    });

    for (const variant of prod.variants) {
      await prisma.productVariant.upsert({
        where: { sku: variant.sku },
        update: {
          productId: savedProduct.id,
          name: variant.name,
          size: variant.size ?? null,
          color: variant.color ?? null,
          price: variant.price,
          stock: variant.stock,
        },
        create: {
          productId: savedProduct.id,
          sku: variant.sku,
          name: variant.name,
          size: variant.size ?? null,
          color: variant.color ?? null,
          price: variant.price,
          stock: variant.stock,
        },
      });
      variantCount += 1;
    }
  }

  console.log(
    `Seeded admin (${admin.email}), ${CATEGORIES.length} categories, ${PRODUCTS.length} products, and ${variantCount} variants.`,
  );
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
