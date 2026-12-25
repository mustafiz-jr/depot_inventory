<?php

namespace Database\Seeders;

use App\Models\Employee;
use App\Models\EmployeeAttendance;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

class DemoEmployeeAttendanceSeeder extends Seeder
{
    public function run(): void
    {
        $depotId = 1;

        $employeesData = [
            [
                'name'                => 'Md. Helal Uddin',
                'designation'         => 'Godown Manager',
                'phone'               => '017' . rand(10000000, 99999999),
                'email'               => 'helal.uddin@depot1.test',
                'address'             => 'Mirpur, Dhaka',
                'joining_date'        => '2025-01-15',
                'salary'              => 15000,
                'present_fridays'     => [6, 20],
                'absent_working_days' => [4, 11, 24],
            ],
            [
                'name'                => 'Zidan',
                'designation'         => 'Deputy Godown Manager',
                'phone'               => '018' . rand(10000000, 99999999),
                'email'               => 'zidan@depot1.test',
                'address'             => 'Uttara, Dhaka',
                'joining_date'        => '2025-03-10',
                'salary'              => 13000,
                'present_fridays'     => [13, 27],
                'absent_working_days' => [3, 16, 25],
            ],
        ];

        $start = Carbon::create(2026, 11, 1);
        $daysInMonth = $start->daysInMonth; // 30

        foreach ($employeesData as $data) {
            $employee = Employee::updateOrCreate(
                [
                    'depot_id' => $depotId,
                    'name'     => $data['name'],
                ],
                [
                    'designation'  => $data['designation'],
                    'phone'        => $data['phone'],
                    'email'        => $data['email'],
                    'address'      => $data['address'],
                    'joining_date' => $data['joining_date'],
                    'salary'       => $data['salary'],
                    'status'       => 'active',
                ]
            );

            $dailyRate = round((float) $employee->salary / 30, 2);

            for ($day = 1; $day <= $daysInMonth; $day++) {
                $date = Carbon::create(2026, 11, $day);
                $isFriday = $date->isFriday();

                if ($isFriday) {
                    if (in_array($day, $data['present_fridays'], true)) {
                        $status = 'full_day';
                        $impact = $dailyRate;
                        $note = 'Friday Duty (Bonus)';
                    } else {
                        $status = 'absent';
                        $impact = 0.0;
                        $note = 'Weekly Off';
                    }
                } else {
                    if (in_array($day, $data['absent_working_days'], true)) {
                        $status = 'absent';
                        $impact = -$dailyRate;
                        $note = 'Absent';
                    } else {
                        $status = 'full_day';
                        $impact = 0.0;
                        $note = null;
                    }
                }

                EmployeeAttendance::updateOrCreate(
                    [
                        'employee_id'     => $employee->id,
                        'attendance_date' => $date->toDateString(),
                    ],
                    [
                        'depot_id'      => $depotId,
                        'status'        => $status,
                        'daily_rate'    => $dailyRate,
                        'earned_amount' => $impact,
                        'ledger_id'     => null,
                        'note'          => $note,
                    ]
                );
            }
        }
    }
}
