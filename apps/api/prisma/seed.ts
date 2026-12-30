import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../dist/generated/prisma/client.js';
import { Role } from '../dist/generated/prisma/enums.js';
import { DEFAULT_ROLE_PERMISSIONS } from '../dist/rbac/rbac.constants.js';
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
  discountPercent?: number;
  images: string[];
  categorySlug: string;
  isFeatured?: boolean;
  isFlashSale?: boolean;
  variants: Array<{
    sku: string;
    name: string;
    size?: string;
    color?: string;
    imageUrl?: string;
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
  {
    name: 'Footwear',
    slug: 'footwear',
    description: 'Everyday sneakers, boots, and comfortable walking shoes.',
    imageUrl: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80',
  },
  {
    name: 'Watches',
    slug: 'watches',
    description: 'Classic analog, minimalist, and smart timepieces.',
    imageUrl: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80',
  },
  {
    name: 'Bags & Wallets',
    slug: 'bags-wallets',
    description: 'Travel backpacks, leather wallets, totes, and daily carry.',
    imageUrl: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&q=80',
  },
  {
    name: 'Beauty & Care',
    slug: 'beauty-care',
    description: 'Skincare, grooming kits, and everyday personal care.',
    imageUrl: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=800&q=80',
  },
  {
    name: 'Sports & Fitness',
    slug: 'sports-fitness',
    description: 'Workout essentials, gym gear, and active recovery tools.',
    imageUrl: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=800&q=80',
  },
  {
    name: 'Kitchen & Dining',
    slug: 'kitchen-dining',
    description: 'Cookware, coffee gear, mugs, and clean kitchen tools.',
    imageUrl: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?w=800&q=80',
  },
  {
    name: 'Books & Stationery',
    slug: 'books-stationery',
    description: 'Notebooks, desk planners, pens, and curated reads.',
    imageUrl: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=800&q=80',
  },
  {
    name: 'Outdoor & Travel',
    slug: 'outdoor-travel',
    description: 'Trekking essentials, bottles, and compact travel gear.',
    imageUrl: 'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=800&q=80',
  },
  {
    name: 'Jewelry',
    slug: 'jewelry',
    description: 'Minimalist rings, chains, bracelets, and everyday pieces.',
    imageUrl: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=800&q=80',
  },
  {
    name: 'Eyewear',
    slug: 'eyewear',
    description: 'UV-protected sunglasses and lightweight everyday frames.',
    imageUrl: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=800&q=80',
  },
];

const PRODUCTS: SeedProductInput[] = [
  {
    name: 'Studio Wireless Headphones',
    slug: 'headphones',
    description:
      'Active noise-canceling over-ear headphones with 40-hour battery life and USB-C fast charging.',
    basePrice: '8999.00',
    discountPercent: 15,
    images: [
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80',
      'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=800&q=80',
      'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=800&q=80',
    ],
    categorySlug: 'electronics',
    isFeatured: true,
    variants: [
      {
        sku: 'EL-HD-BLK',
        name: 'Matte Black',
        color: 'Black',
        imageUrl: 'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=800&q=80',
        price: '8999.00',
        stock: 18,
      },
      {
        sku: 'EL-HD-SLV',
        name: 'Brushed Silver',
        color: 'Silver',
        imageUrl: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=800&q=80',
        price: '9499.00',
        stock: 4,
      },
    ],
  },
  {
    name: 'Compact Mechanical Keyboard',
    slug: 'keyboard',
    description:
      '75% hot-swappable mechanical keyboard with tactile switches and aluminum top frame.',
    basePrice: '6499.00',
    images: [
      'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=800&q=80',
      'https://images.unsplash.com/photo-1595225476474-87563907a212?w=800&q=80',
      'https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?w=800&q=80',
    ],
    categorySlug: 'electronics',
    isFeatured: true,
    variants: [
      {
        sku: 'EL-KB-GRY',
        name: 'Space Gray / Tactile',
        color: 'Gray',
        imageUrl: 'https://images.unsplash.com/photo-1595225476474-87563907a212?w=800&q=80',
        price: '6499.00',
        stock: 12,
      },
      {
        sku: 'EL-KB-WHT',
        name: 'Chalk White / Linear',
        color: 'White',
        imageUrl: 'https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?w=800&q=80',
        price: '6499.00',
        stock: 7,
      },
    ],
  },
  {
    name: 'GaN 65W USB-C Fast Charger',
    slug: 'usbc-charger',
    description:
      'Dual-port GaN travel charger capable of powering laptops, tablets, and phones simultaneously.',
    basePrice: '2499.00',
    discountPercent: 20,
    images: ['https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=800&q=80'],
    categorySlug: 'electronics',
    isFlashSale: true,
    variants: [
      {
        sku: 'EL-CH-65W',
        name: '65W Dual USB-C',
        color: 'Black',
        imageUrl: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=800&q=80',
        price: '2499.00',
        stock: 30,
      },
    ],
  },
  {
    name: 'Heavyweight Organic Cotton Hoodie',
    slug: 'cotton-hoodie',
    description:
      '420gsm French terry organic cotton hoodie with relaxed drop-shoulder fit.',
    basePrice: '3499.00',
    images: [
      'https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=800&q=80',
      'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=800&q=80',
      'https://images.unsplash.com/photo-1578587018452-892bacefd3f2?w=800&q=80',
    ],
    categorySlug: 'apparel',
    variants: [
      {
        sku: 'AP-HD-BLK-M',
        name: 'Charcoal / M',
        size: 'M',
        color: 'Charcoal',
        imageUrl: 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=800&q=80',
        price: '3499.00',
        stock: 15,
      },
      {
        sku: 'AP-HD-BLK-L',
        name: 'Charcoal / L',
        size: 'L',
        color: 'Charcoal',
        imageUrl: 'https://images.unsplash.com/photo-1578587018452-892bacefd3f2?w=800&q=80',
        price: '3499.00',
        stock: 10,
      },
      {
        sku: 'AP-HD-OAT-M',
        name: 'Oatmeal / M',
        size: 'M',
        color: 'Oatmeal',
        imageUrl: 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=800&q=80',
        price: '3499.00',
        stock: 3,
      },
    ],
  },
  {
    name: 'Everyday Supima Crew Tee',
    slug: 'crew-tee',
    description:
      'Breathable long-staple Supima cotton crew neck t-shirt pre-shrunk for a clean drape.',
    basePrice: '1299.00',
    discountPercent: 10,
    images: [
      'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=80',
      'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=800&q=80',
      'https://images.unsplash.com/photo-1503341504253-dff4815485f1?w=800&q=80',
    ],
    categorySlug: 'apparel',
    isFlashSale: true,
    variants: [
      {
        sku: 'AP-TE-WHT-M',
        name: 'White / M',
        size: 'M',
        color: 'White',
        imageUrl: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=80',
        price: '1299.00',
        stock: 25,
      },
      {
        sku: 'AP-TE-WHT-L',
        name: 'White / L',
        size: 'L',
        color: 'White',
        imageUrl: 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=800&q=80',
        price: '1299.00',
        stock: 20,
      },
      {
        sku: 'AP-TE-NVY-L',
        name: 'Navy / L',
        size: 'L',
        color: 'Navy',
        imageUrl: 'https://images.unsplash.com/photo-1503341504253-dff4815485f1?w=800&q=80',
        price: '1299.00',
        stock: 14,
      },
    ],
  },
  {
    name: 'Weatherproof Commuter Backpack',
    slug: 'backpack',
    description:
      '22L water-resistant recycled nylon backpack with padded 16-inch laptop sleeve.',
    basePrice: '4299.00',
    images: [
      'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80',
      'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&q=80',
      'https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?w=800&q=80',
    ],
    categorySlug: 'apparel',
    isFeatured: true,
    variants: [
      {
        sku: 'AP-BP-BLK',
        name: 'Obsidian Black 22L',
        color: 'Black',
        imageUrl: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80',
        price: '4299.00',
        stock: 9,
      },
      {
        sku: 'AP-BP-OLV',
        name: 'Olive Moss 22L',
        color: 'Olive',
        imageUrl: 'https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?w=800&q=80',
        price: '4299.00',
        stock: 4,
      },
    ],
  },
  {
    name: 'Stoneware Pour-Over Coffee Set',
    slug: 'coffee-set',
    description:
      'Hand-glazed ceramic dripper and 500ml carafe designed for clean morning brews.',
    basePrice: '2899.00',
    images: [
      'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=800&q=80',
      'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800&q=80',
    ],
    categorySlug: 'home-living',
    variants: [
      {
        sku: 'HL-CF-SND',
        name: 'Sandstone Glaze',
        color: 'Sand',
        imageUrl: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800&q=80',
        price: '2899.00',
        stock: 11,
      },
      {
        sku: 'HL-CF-SLT',
        name: 'Slate Matte',
        color: 'Slate',
        imageUrl: 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?w=800&q=80',
        price: '2899.00',
        stock: 6,
      },
    ],
  },
  {
    name: 'Minimalist LED Desk Lamp',
    slug: 'desk-lamp',
    description:
      'Stepless dimming aluminum task lamp with warm-to-daylight color temperature control.',
    basePrice: '3299.00',
    discountPercent: 25,
    images: [
      'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=800&q=80',
      'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?w=800&q=80',
      'https://images.unsplash.com/photo-1540932239986-30128078f3c5?w=800&q=80',
    ],
    categorySlug: 'home-living',
    isFlashSale: true,
    variants: [
      {
        sku: 'HL-LP-BLK',
        name: 'Anodized Black',
        color: 'Black',
        imageUrl: 'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?w=800&q=80',
        price: '3299.00',
        stock: 14,
      },
      {
        sku: 'HL-LP-BRS',
        name: 'Warm Brass',
        color: 'Brass',
        imageUrl: 'https://images.unsplash.com/photo-1540932239986-30128078f3c5?w=800&q=80',
        price: '3699.00',
        stock: 2,
      },
    ],
  },
  {
    name: 'USB-C 7-in-1 Multiport Hub',
    slug: 'usbc-hub',
    description:
      'Aluminum USB-C hub with 4K HDMI, 100W PD pass-through, SD/TF card slots, and dual USB-A 3.0.',
    basePrice: '2999.00',
    images: [
      'https://images.unsplash.com/photo-1625842268584-8f3296236761?w=800&q=80',
      'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=800&q=80',
    ],
    categorySlug: 'electronics',
    variants: [
      {
        sku: 'EL-HB-GRY',
        name: 'Space Gray',
        color: 'Gray',
        imageUrl: 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=800&q=80',
        price: '2999.00',
        stock: 22,
      },
      {
        sku: 'EL-HB-SLV',
        name: 'Silver',
        color: 'Silver',
        imageUrl: 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=800&q=80',
        price: '2999.00',
        stock: 10,
      },
    ],
  },
  {
    name: 'Wireless Charging Pad 15W',
    slug: 'wireless-charger',
    description:
      'Slim fabric-wrapped Qi fast wireless charger with foreign-object detection and braided USB-C cable.',
    basePrice: '1999.00',
    images: ['https://images.unsplash.com/photo-1615526675159-e248c3021d3f?w=800&q=80'],
    categorySlug: 'electronics',
    variants: [
      {
        sku: 'EL-WC-BLK',
        name: 'Charcoal 15W',
        color: 'Black',
        imageUrl: 'https://images.unsplash.com/photo-1586953208448-b95a79798f07?w=800&q=80',
        price: '1999.00',
        stock: 19,
      },
      {
        sku: 'EL-WC-WHT',
        name: 'Stone White 15W',
        color: 'White',
        imageUrl: 'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=800&q=80',
        price: '1999.00',
        stock: 5,
      },
    ],
  },
  {
    name: 'Merino Wool Ribbed Beanie',
    slug: 'wool-beanie',
    description:
      'Soft 100% Australian merino wool knit beanie that regulates warmth without itch.',
    basePrice: '1499.00',
    images: [
      'https://images.unsplash.com/photo-1576871337632-b9aef4c17ab9?w=800&q=80',
      'https://images.unsplash.com/photo-1575428652377-a2d80e2277fc?w=800&q=80',
    ],
    categorySlug: 'apparel',
    variants: [
      {
        sku: 'AP-BN-CHR',
        name: 'Charcoal',
        color: 'Charcoal',
        imageUrl: 'https://images.unsplash.com/photo-1575428652377-a2d80e2277fc?w=800&q=80',
        price: '1499.00',
        stock: 16,
      },
      {
        sku: 'AP-BN-FGR',
        name: 'Forest Green',
        color: 'Green',
        imageUrl: 'https://images.unsplash.com/photo-1521369909029-2afed882baee?w=800&q=80',
        price: '1499.00',
        stock: 8,
      },
    ],
  },
  {
    name: 'Insulated Stainless Tumbler',
    slug: 'tumbler',
    description:
      'Double-wall vacuum insulated 500ml tumbler that keeps drinks hot for 12h or cold for 24h.',
    basePrice: '1699.00',
    discountPercent: 15,
    images: [
      'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=800&q=80',
      'https://images.unsplash.com/photo-1523362628745-0c100150b504?w=800&q=80',
      'https://images.unsplash.com/photo-1544816155-12df9643f363?w=800&q=80',
    ],
    categorySlug: 'home-living',
    isFlashSale: true,
    variants: [
      {
        sku: 'HL-TM-BLK',
        name: 'Matte Black 500ml',
        color: 'Black',
        imageUrl: 'https://images.unsplash.com/photo-1523362628745-0c100150b504?w=800&q=80',
        price: '1699.00',
        stock: 24,
      },
      {
        sku: 'HL-TM-SAG',
        name: 'Sage Green 500ml',
        color: 'Sage',
        imageUrl: 'https://images.unsplash.com/photo-1544816155-12df9643f363?w=800&q=80',
        price: '1699.00',
        stock: 12,
      },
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
      passwordHash,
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

  const staffPasswordHash = await hashPassword('staff1234');
  const staff = await prisma.user.upsert({
    where: { email: 'staff@meroshop.com' },
    update: {
      name: 'Store Staff',
      passwordHash: staffPasswordHash,
      role: Role.STAFF,
      isActive: true,
    },
    create: {
      email: 'staff@meroshop.com',
      name: 'Store Staff',
      passwordHash: staffPasswordHash,
      role: Role.STAFF,
      isActive: true,
    },
  });

  const customerPasswordHash = await hashPassword('customer1234');
  const customer = await prisma.user.upsert({
    where: { email: 'customer@meroshop.com' },
    update: {
      name: 'Demo Customer',
      phone: '+977 9800000001',
      passwordHash: customerPasswordHash,
      role: Role.CUSTOMER,
      isActive: true,
    },
    create: {
      email: 'customer@meroshop.com',
      name: 'Demo Customer',
      phone: '+977 9800000001',
      passwordHash: customerPasswordHash,
      role: Role.CUSTOMER,
      isActive: true,
    },
  });

  const customerAddrCount = await prisma.address.count({ where: { userId: customer.id } });
  if (customerAddrCount === 0) {
    await prisma.address.create({
      data: {
        userId: customer.id,
        label: 'Home',
        fullName: 'Demo Customer',
        phone: '+977 9800000001',
        street: '12 Durbar Marg',
        city: 'Kathmandu',
        state: 'Bagmati',
        postalCode: '44600',
        country: 'Nepal',
        isDefault: true,
      },
    });
  }

  const alicePasswordHash = await hashPassword('alice1234');
  const alice = await prisma.user.upsert({
    where: { email: 'alice@meroshop.com' },
    update: {
      name: 'Alice Sharma',
      phone: '+977 9800000002',
      passwordHash: alicePasswordHash,
      role: Role.CUSTOMER,
      isActive: true,
    },
    create: {
      email: 'alice@meroshop.com',
      name: 'Alice Sharma',
      phone: '+977 9800000002',
      passwordHash: alicePasswordHash,
      role: Role.CUSTOMER,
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

    const skus = prod.variants.map((v) => v.sku);
    const existingProduct =
      (await prisma.product.findUnique({ where: { slug: prod.slug } })) ??
      (await prisma.product.findFirst({
        where: {
          OR: [{ variants: { some: { sku: { in: skus } } } }, { name: prod.name }],
        },
      }));

    const productData = {
      name: prod.name,
      slug: prod.slug,
      description: prod.description,
      basePrice: prod.basePrice,
      discountPercent: prod.discountPercent ?? 0,
      images: prod.images,
      categoryId,
      isActive: true,
      isFeatured: Boolean(prod.isFeatured),
      isFlashSale: Boolean(prod.isFlashSale),
      flashSaleEndsAt: prod.isFlashSale ? new Date(Date.now() + 24 * 60 * 60 * 1000) : null,
    };

    const savedProduct = existingProduct
      ? await prisma.product.update({
          where: { id: existingProduct.id },
          data: productData,
        })
      : await prisma.product.create({
          data: productData,
        });

    for (const variant of prod.variants) {
      await prisma.productVariant.upsert({
        where: { sku: variant.sku },
        update: {
          productId: savedProduct.id,
          name: variant.name,
          size: variant.size ?? null,
          color: variant.color ?? null,
          ImageUrl: variant.imageUrl ?? null,
          price: variant.price,
          stock: variant.stock,
        },
        create: {
          productId: savedProduct.id,
          sku: variant.sku,
          name: variant.name,
          size: variant.size ?? null,
          color: variant.color ?? null,
          ImageUrl: variant.imageUrl ?? null,
          price: variant.price,
          stock: variant.stock,
        },
      });
      variantCount += 1;
    }
  }

  const existingPermCount = await prisma.rolePermission.count();
  if (existingPermCount === 0) {
    const rolePermissionsData = Object.entries(DEFAULT_ROLE_PERMISSIONS).flatMap(
      ([role, permissions]) =>
        permissions.map((permission) => ({
          role: role as Role,
          permission,
        })),
    );
    await prisma.rolePermission.createMany({
      data: rolePermissionsData,
      skipDuplicates: true,
    });
  }

  const defaultVouchers = [
    {
      code: 'WELCOME10',
      title: 'Welcome 10% Off',
      description: 'Automatically given to new shoppers on their first order.',
      type: 'PERCENT' as const,
      value: '10.00',
      minOrder: '0.00',
      maxDiscount: '500.00',
      isNewUser: true,
      isActive: true,
      validDays: 7,
    },
    {
      code: 'SAVE200',
      title: 'Rs. 200 Off',
      description: 'Save Rs. 200 on orders of Rs. 1,500 or more.',
      type: 'FIXED' as const,
      value: '200.00',
      minOrder: '1500.00',
      maxDiscount: null,
      isNewUser: false,
      isActive: true,
      validDays: 14,
    },
    {
      code: 'FESTIVE15',
      title: 'Festive 15% Off',
      description: 'Save 15% on orders of Rs. 3,000 or more (up to Rs. 1,000 off).',
      type: 'PERCENT' as const,
      value: '15.00',
      minOrder: '3000.00',
      maxDiscount: '1000.00',
      isNewUser: false,
      isActive: true,
      validDays: 30,
    },
  ];

  for (const v of defaultVouchers) {
    await prisma.voucher.upsert({
      where: { code: v.code },
      update: {
        title: v.title,
        description: v.description,
        type: v.type,
        value: v.value,
        minOrder: v.minOrder,
        maxDiscount: v.maxDiscount,
        isNewUser: v.isNewUser,
        isActive: v.isActive,
        validDays: v.validDays,
      },
      create: v,
    });
  }

  console.log(
    `Seeded users (${admin.email}, ${staff.email}, ${customer.email}, ${alice.email}), ${CATEGORIES.length} categories, ${PRODUCTS.length} products, ${variantCount} variants, and ${defaultVouchers.length} vouchers.`,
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
