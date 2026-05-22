import { Module } from '@nestjs/common';

// eslint-disable-next-line import/no-unresolved
import { AuthModule } from 'src/common/auth/auth.module';

import { CustomerController } from './customer.controller';
import { CustomerService } from './customer.service';
import { CUSTOMER_AUTH_SERVICE } from './interfaces/customer-auth.service.interface';

@Module({
  imports: [AuthModule],
  controllers: [CustomerController],
  providers: [
    CustomerService,
    { provide: CUSTOMER_AUTH_SERVICE, useExisting: CustomerService },
  ],
  exports: [CustomerService, CUSTOMER_AUTH_SERVICE],
})
export class CustomerModule {}
