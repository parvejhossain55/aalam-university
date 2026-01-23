import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';

export enum ROLE {
  STUDENT = 'STUDENT',
  INSTRUCTOR = 'INSTRUCTOR',
  ADMIN = 'ADMIN',
}

@Entity()
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ unique: true })
  email: string;

  @Column()
  password: string;

  @Column()
  image: string;

  @Column({ default: true })
  is_active: boolean;

  @Column({
    type: 'enum',
    enum: ROLE,
    default: ROLE.STUDENT,
  })
  role: ROLE;

  @Column({ nullable: true })
  refreshToken: string;

  @Column({ nullable: true })
  resetToken: string;

  @Column({ type: 'timestamp', nullable: true })
  resetTokenExpiry: Date;
}