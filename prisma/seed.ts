import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient() as any;

async function main() {
  // prettier-ignore
  const categories = [
    { name: 'Fitness',     slug: 'fitness',     icon: '💪' },
    { name: 'Coding',      slug: 'coding',      icon: '💻' },
    { name: 'Business',    slug: 'business',    icon: '📈' },
    { name: 'Finance',     slug: 'finance',     icon: '💰' },
    { name: 'Language',    slug: 'language',    icon: '🗣️' },
    { name: 'Cooking',     slug: 'cooking',     icon: '🍳' },
    { name: 'Design',      slug: 'design',      icon: '🎨' },
    { name: 'Mindset',     slug: 'mindset',     icon: '🧠' },
    { name: 'Marketing',   slug: 'marketing',   icon: '📣' },
    { name: 'Photography', slug: 'photography', icon: '📷' },
  ];

  for (const cat of categories) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      create: cat,
      update: { name: cat.name, icon: cat.icon },
    });
  }

  console.log('✅ Categories seeded successfully');
}

void main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
