import { Module } from '@nestjs/common';

import { CommonModule } from '../common/common.module';
import { CreatorPlanCommonModule } from '../common/creator-plan/creator-plan.module';
import { CategoriesModule } from '../modules/categories/categories.module';
import { CreatorPlanDaysModule } from '../modules/creator-plan-days/creator-plan-days.module';
import { CreatorPlanStepsModule } from '../modules/creator-plan-steps/creator-plan-steps.module';
import { CreatorPlansModule } from '../modules/creator-plans/creator-plans.module';
import { CustomerModule } from '../modules/customer/customer.module';
import { DaysModule } from '../modules/days/days.module';
import { EnrollmentsModule } from '../modules/enrollments/enrollments.module';
import { ItemsModule } from '../modules/items/items.module';
import { PlansModule } from '../modules/plans/plans.module';
import { ShortLinksModule } from '../modules/shortlinks/shortlinks.module';
import { StepsModule } from '../modules/steps/steps.module';
import { TagsModule } from '../modules/tags/tags.module';

@Module({
  imports: [
    CommonModule,
    CreatorPlanCommonModule,
    CustomerModule,
    DaysModule,
    ItemsModule,
    PlansModule,
    ShortLinksModule,
    StepsModule,
    CreatorPlansModule,
    CreatorPlanDaysModule,
    CreatorPlanStepsModule,
    EnrollmentsModule,
    CategoriesModule,
    TagsModule,
  ],
})
export class AppModule {}

