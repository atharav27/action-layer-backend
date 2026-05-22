import { registerAs } from '@nestjs/config';

export default registerAs(
  'aws',
  (): Record<string, any> => ({
    accessKey: process.env.AWS_ACCESS_KEY,
    secretKey: process.env.AWS_SECRET_KEY,
    region: process.env.AWS_REGION ?? 'ap-south-1',

    s3: {
      bucket: process.env.AWS_BUCKET,
      linkExpire: parseInt(process.env.AWS_PRESIGN_LINK_EXPIRES ?? '1200', 10),
    },
  }),
);
