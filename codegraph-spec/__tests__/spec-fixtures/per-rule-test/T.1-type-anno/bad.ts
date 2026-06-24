export class UserService {
  repository;
  async findById(id) { return this.repository.findById(id); }
  async save(user) { return this.repository.save(user); }
}
