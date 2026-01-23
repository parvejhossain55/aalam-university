import { Controller, Delete, Get, Param, Put, Body } from "@nestjs/common";
import { UsersService } from "./users.service";
import { UpdateUserDto } from "./users.dto";

@Controller('users')
export class UsersController {
    constructor(private readonly usersService: UsersService) {}

    @Get(':id')
    async get(@Param('id') id: string) {
        return this.usersService.findOne(+id);
    }

    @Put(':id')
    async update(@Param('id') id: string, @Body() body: UpdateUserDto) {
        return this.usersService.update(+id, body);
    }

    @Delete(':id')
    async remove(@Param('id') id: string) {
        return this.usersService.remove(+id);
    }
}