import { type CallHandler, type ExecutionContext, Injectable, type NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { Observable } from 'rxjs';
import type { AuthContext } from '../auth/session.guard.js';
import { FEATURE_METADATA, FeatureDisabledException, type SchoolFeature } from './school-features.js';
import { SchoolFeaturesService } from './school-features.service.js';

/**
 * Refuses routes marked @RequiresFeature(...) when the school they act on has that tool
 * turned off. An interceptor rather than a guard so it runs after SessionGuard, whatever
 * order a controller lists its guards in, and can read who is signed in.
 */
@Injectable()
export class FeatureInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly features: SchoolFeaturesService,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const feature = this.reflector.getAllAndOverride<SchoolFeature | undefined>(FEATURE_METADATA, [context.getHandler(), context.getClass()]);
    if (feature && context.getType() === 'http') {
      const req = context.switchToHttp().getRequest<Request & { auth?: AuthContext }>();
      if (req.auth) {
        const schoolId = typeof req.params?.schoolId === 'string' ? req.params.schoolId : undefined;
        const disabled = await this.features.disabledFor(req.auth.userId, schoolId);
        if (disabled?.includes(feature)) throw new FeatureDisabledException(feature);
      }
    }
    return next.handle();
  }
}
