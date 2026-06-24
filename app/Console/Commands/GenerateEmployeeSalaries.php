<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Http\Controllers\EmployeeController;
use Illuminate\Http\Request;

class GenerateEmployeeSalaries extends Command
{
    protected $signature = 'employees:generate-salaries {--depot_id=all}';
    protected $description = 'Auto generate employee salaries for current month';

    public function handle()
    {
        $controller = new EmployeeController();
        $request = new Request();

        $depotId = $this->option('depot_id');
        if ($depotId && $depotId !== 'all') {
            $request->merge(['depot_id' => $depotId]);
        }

        $response = $controller->generateAllSalary($request);
        $data = $response->getData();

        $this->info($data->message ?? 'Done');
        return 0;
    }
}
