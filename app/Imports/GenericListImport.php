<?php

namespace App\Imports;

use Maatwebsite\Excel\Concerns\ToModel;
use Maatwebsite\Excel\Concerns\WithHeadingRow;
use Illuminate\Support\Facades\Auth;

class GenericListImport implements ToModel, WithHeadingRow
{
    protected $modelClass;
    protected $user;
    protected $listType;

    public function __construct(string $modelClass, $user, string $listType)
    {
        $this->modelClass = $modelClass;
        $this->user = $user;
        $this->listType = $listType;
    }

    public function model(array $row)
    {
        unset($row['id'], $row['password'], $row['remember_token'], $row['email_verified_at']);
        if ($this->listType !== 'roles') {
            unset($row['depot_id']);
            if ($this->user->depot_id) {
                $row['depot_id'] = $this->user->depot_id;
            } else {
                throw new \Exception("Authenticated user does not have a valid depot ID.");
            }
        }

        return new $this->modelClass($row);
    }
}
