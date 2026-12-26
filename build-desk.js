import sharp from 'sharp'
await sharp('public/desk.png').webp({quality:84}).toFile('public/desk.webp')
