import { Module } from '@nestjs/common';

import { CommonModule } from '../common/common.module';
import { CustomerModule } from '../modules/customer/customer.module';
import { DaysModule } from '../modules/days/days.module';
import { ItemsModule } from '../modules/items/items.module';
import { PlansModule } from '../modules/plans/plans.module';
import { ShortLinksModule } from '../modules/shortlinks/shortlinks.module';
import { StepsModule } from '../modules/steps/steps.module';

@Module({
  imports: [
    CommonModule,
    CustomerModule,
    DaysModule,
    ItemsModule,
    PlansModule,
    ShortLinksModule,
    StepsModule,
  ],
})
export class AppModule {}
