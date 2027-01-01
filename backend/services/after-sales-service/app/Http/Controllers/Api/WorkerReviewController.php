<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Domain\AfterSales\Reviews\ReviewService;
use App\Support\ApiResponse;
use App\Support\AuthenticatedActor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WorkerReviewController
{
    public function __construct(
        private readonly ReviewService $reviewService
    ) {}

    public function index(Request $request): JsonResponse
    {
        /** @var AuthenticatedActor $actor */
        $actor = $request->attributes->get('actor');
        $perPage = (int) $request->query('per_page', 50);

        $result = $this->reviewService->getWorkerReviews((string) $actor->id, $perPage);

        return ApiResponse::success($result['reviews'], 200, [
            'summary' => $result['summary'],
            'pagination' => $result['pagination'],
        ]);
    }
}
