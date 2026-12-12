import { Router } from 'express';
import {
  queryWeatherAgent,
  queryMapsAgent,
  queryEventsAgent,
  queryBudgetEstimator,
  compareDestinations,
  getComparisonHistory,
} from '../controllers/agent.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  weatherAgentSchema,
  mapsAgentSchema,
  eventsAgentSchema,
  budgetEstimateSchema,
  compareDestinationsSchema,
} from '../validators/agent.validator.js';

const router = Router();

router.use(authMiddleware);

router.post('/weather', validate(weatherAgentSchema), queryWeatherAgent);
router.post('/maps', validate(mapsAgentSchema), queryMapsAgent);
router.post('/events', validate(eventsAgentSchema), queryEventsAgent);
router.post('/budget-estimate', validate(budgetEstimateSchema), queryBudgetEstimator);
router.post('/compare', validate(compareDestinationsSchema), compareDestinations);
router.get('/comparisons', getComparisonHistory);

export default router;
