import { Extraction, ExtractionCreationAttributes } from '../models';

export interface IExtractionRepository {
  create(data: ExtractionCreationAttributes): Promise<Extraction>;
  findAll(): Promise<Extraction[]>;
  findById(id: number): Promise<Extraction | null>;
  updateEmailCount(id: number, count: number): Promise<void>;
  delete(id: number): Promise<boolean>;
}

class ExtractionRepository implements IExtractionRepository {
  async create(data: ExtractionCreationAttributes): Promise<Extraction> {
    return await Extraction.create(data);
  }

  async findAll(): Promise<Extraction[]> {
    return await Extraction.findAll({
      order: [['createdAt', 'DESC']],
    });
  }

  async findById(id: number): Promise<Extraction | null> {
    return await Extraction.findByPk(id);
  }

  async updateEmailCount(id: number, count: number): Promise<void> {
    await Extraction.update({ emailCount: count }, { where: { id } });
  }

  async delete(id: number): Promise<boolean> {
    const deleted = await Extraction.destroy({ where: { id } });
    return deleted > 0;
  }
}

export default new ExtractionRepository();
